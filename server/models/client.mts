import mongoose from 'mongoose';

import getConfig from '../config.mts';

const ClientSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  token: {
    type: String,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: getConfig('refreshTokenLiveTime'),
    required: true,
  },
});

export default mongoose.model('Client', ClientSchema);
