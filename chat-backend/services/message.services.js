const Message = require('../models/message.js');
const { esClient, indexMessage, MESSAGE_INDEX } = require('../utils/elastic.js');

const saveAndDeliverMessage = async ({
    conversation,
    senderId,
    text,
    attachment,
    io
}) => {
    // Your existing logic goes here
    console.log("text:", text);
//1 create the message
const created = await Message.create({
     conversation: conversation._id,
        sender: senderId,
        text,
        attachment,
        readBy: [senderId]
});

//2 Update the conversations Message
conversation.lastMessage = created._id;
await conversation.save();

await indexMessage(created);
//4. Populate sender details
await created.populate('sender', 'username avatar');

const otherParticipants = conversation.participants.filter(
    (p) => String(p) !== String(senderId)
);

otherParticipants.forEach((participantId) => {
    io.to(`user:${participantId}`).emit('message:new', created);
});

return created;
};

module.exports = { saveAndDeliverMessage };