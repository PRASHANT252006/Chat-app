const { Client } = require('@elastic/elasticsearch');

const esClient = new Client({ node: process.env.ELASTIC_URL || 'http://localhost:9200' });
const MESSAGE_INDEX = 'messages';

const setupElastic = async () => {
    const exists = await esClient.indices.exists({ index: MESSAGE_INDEX });
    if (!exists) {
        await esClient.indices.create({
            index: MESSAGE_INDEX,
            mappings: {
                properties: {
                    conversation: { type: 'keyword' },
                    sender: { type: 'keyword' },
                    text: { type: 'text' },
                    createdAt: { type: 'date' }
                }
            }
        });
    }
    console.log('Elasticsearch ready');
};

const toDocument = (message) => ({
    conversation: String(message.conversation),
    sender: String(message.sender?._id || message.sender),
    text: message.text,
    createdAt: message.createdAt
});

const indexMessage = async (message) => {
    try {
        await esClient.index({
            index: MESSAGE_INDEX,
            id: String(message._id),
            document: toDocument(message)
        });
    } catch (error) {
        console.log('Elastic index error:', error.message);
    }
};

module.exports = { esClient, setupElastic, indexMessage, toDocument, MESSAGE_INDEX };