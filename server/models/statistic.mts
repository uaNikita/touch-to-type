import mongoose from 'mongoose';

import type { MongoDoc } from '../types.mts';

const StatisticSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  start: {
    type: Date,
    required: true,
  },
  end: {
    type: Date,
    required: true,
  },
  keyboard: {
    type: String,
    required: true,
  },
  mode: {
    type: String,
    required: true,
  },
}, {
  strict: false,
});

StatisticSchema.set('toObject', {
  transform(doc: MongoDoc, ret: MongoDoc) {
    const retParam = ret;

    delete retParam._id;
    delete retParam.__v;
    delete retParam.user;

    retParam.start = retParam.start.getTime();
    retParam.end = retParam.end.getTime();
  },
});

export default mongoose.model('Statistic', StatisticSchema);
