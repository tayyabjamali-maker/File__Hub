const mongoose = require('mongoose');

const fileSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
    },
    storedName: {
      type: String,
      required: true,
      unique: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      enum: ['image', 'video', 'pdf'],
      required: true,
    },
    size: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { timestamps: true }
);

// Fast search for "all files of this user, of this type"
fileSchema.index({ owner: 1, category: 1 });

// Do not send the internal stored name in API responses
fileSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.storedName;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('File', fileSchema);