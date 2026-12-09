const { customApiError } = require('../error/customApiError.js');
const Message = require('../models/message.js');
const { esClient, indexMessage, MESSAGE_INDEX } = require('../utils/elastic.js');
const Conversation = require('../models/conversation.js');
const {checkConversationAccess}=require('../utils/checkConversationAccess.js')
const {saveAndDeliverMessage}=require('../services/message.services.js')
const { uploadOnCloudinary } = require('../utils/cloudinary.js');
const getMessages = async (req, res) => {
    const { conversationId } = req.params;

    await checkConversationAccess(conversationId, req.user._id);

    const messages = await Message.find({ conversation: conversationId })
        .populate('sender', 'username avatar')
        .sort({ createdAt: 1 });

    return res.status(200).json(messages);
};

const sendMessage = async (req, res) => {
    console.log('BODY:', req.body, 'FILE:', req.file?.originalname);
    const { conversationId } = req.params;
    const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
    let uploadStarted = false;

    try {
        if (!text && !req.file) {
            throw new customApiError(400, 'Please send something');
        }
        if (text.length > 2000) {
            throw new customApiError(400, 'Message is too long');
        }

        const found = await checkConversationAccess(conversationId, req.user._id);

        let attachment = null;
        if (req.file) {
            uploadStarted = true;
            const response = await uploadOnCloudinary(req.file.path);
            if (!response) {
                throw new customApiError(502, 'File upload failed');
            }
            attachment = {
                url: response.secure_url,
                publicId: response.public_id,
                kind: req.file.mimetype.startsWith('image/') ? 'image' : 'file',
                name: req.file.originalname,
                size: req.file.size,
                mimeType: req.file.mimetype
            };
        }

        const created = await saveAndDeliverMessage({
            attachment,
            conversation: found,
            senderId: req.user._id,
            text,
            io: req.app.get('io')
        });

        return res.status(201).json(created);
    } finally {
        if (req.file && !uploadStarted && fs.existsSync(req.file.path)) {
            await fs.promises.unlink(req.file.path);
        }
    }
};

const markMessagesRead = async (req, res) => {
     const conversationId=req.params.conversationId;
     const conversation = await checkConversationAccess(
    conversationId,
    req.user._id
);
await Message.updateMany(
    {
        conversation: conversation._id,
        readBy: { $ne: req.user._id }
    },
    {
        //Unlike $push, $addToSet adds an element only if it doesn't already exist in the array.
        $addToSet: {
            readBy: req.user._id
        }
    }
);
return res.status(200).json({
    conversationId,
    unreadCount: 0
});
};
const searchMessages = async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    if (!q || q.length > 100) {
        throw new customApiError(400, 'Search text must be 1 to 100 characters');
    }

    const mine = await Conversation.find({ participants: req.user._id }).select('_id').lean();
    const conversationIds = mine.map((c) => String(c._id));

    if (conversationIds.length === 0) {
        return res.status(200).json([]);
    }

    let result;
    try {
        result = await esClient.search({
            index: MESSAGE_INDEX,
            size: 20,
            query: {
                bool: {
                    must: [
                        {
                            bool: {
                                should: [
                                    { match: { text: { query: q, fuzziness: 'AUTO' } } },
                                    { match_phrase_prefix: { text: { query: q } } }
                                ],
                                minimum_should_match: 1
                            }
                        }
                    ],
                    filter: [{ terms: { conversation: conversationIds } }]
                }
            }
        });
    } catch (error) {
        console.log('Elastic search error:', error.message);
        throw new customApiError(503, 'Search is not available right now');
    }

    const hitIds = result.hits.hits.map((h) => h._id);
    if (hitIds.length === 0) {
        return res.status(200).json([]);
    }

    const messages = await Message.find({ _id: { $in: hitIds } })
        .populate('sender', 'username avatar');

    const order = new Map(hitIds.map((id, index) => [id, index]));
    messages.sort((a, b) => order.get(String(a._id)) - order.get(String(b._id)));

    return res.status(200).json(messages);
};
module.exports = { getMessages, sendMessage, markMessagesRead, searchMessages };