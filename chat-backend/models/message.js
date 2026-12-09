const mongoose = require('mongoose')

const messageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'conversation',
      required: true
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'user',
      required: true
    },
    text: {
      type: String,
      default: '',
    },
    readBy:[{
type:mongoose.Schema.Types.ObjectId,
ref:'user'
  }],
 attachment: {
    url: {
        type: String,
        default: ''
    },
    publicId: {
        type: String,
        default: ''
    },
    kind: {
        type: String,
        enum: ['image', 'file']
    },
    name: {
        type: String,
        default: ''
    },
    size: {
        type: Number
    },
    mimeType: {
        type: String,
        default: ''
    }
}
  },
  { timestamps: true }
)

module.exports = mongoose.model('Message', messageSchema)