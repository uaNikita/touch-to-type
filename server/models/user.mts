import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

import getConfig from '../config.mts';

// constants/ is plain esm and nothing else in it is reached from here, so node loads
// the one module straight from source rather than through the ssr bundle
import { defaults, defaultsWhichCanBeOverwrittenByLS } from '../../constants/defaultState.ts';

import type { MongoDoc } from '../types.mts';

const UserSchema = new mongoose.Schema({
  name: String,
  email: {
    type: String,
    required: true,
    match: [
      // eslint-disable-next-line no-useless-escape
      /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/,
      '{PATH} is not a valid',
    ],
  },
  bio: String,
  password: {
    type: String,
    required: true,
  },
  newPassword: {
    type: String,
  },
  active: {
    type: Boolean,
    default: false,
  },
  // current mode
  mode: {
    type: String,
    default: 'syllable',
  },
  keyboard: {
    type: String,
    // defaults.keyboard, which is what this read while require() made the whole
    // module `any`, does not exist — so the field had no default at all
    default: defaults.user.keyboard,
  },
  metronome: {
    on: {
      type: Boolean,
      default: defaults.user.metronome.on,
    },
    interval: {
      type: Number,
      default: defaults.user.metronome.interval,
    },
  },
  modes: {
    text: {
      selectedId: {
        type: Number,
        default: defaults.text.selectedId,
      },
      entities: {
        type: Array,
        default: defaultsWhichCanBeOverwrittenByLS.text.entities,
      },
    },
    syllable: {
      mode: {
        type: String,
        default: 'fingers',
      },
      fingers: {
        maxLettersInWord: {
          type: Number,
          default: defaults.syllable.fingers.options.maxLettersInWord,
        },
        setSize: {
          type: Number,
          default: defaults.syllable.fingers.options.setSize,
        },
      },
      free: {
        maxLettersInWord: {
          type: Number,
          default: defaults.syllable.free.options.maxLettersInWord,
        },
        letters: {
          type: Array,
          default: defaults.syllable.free.options.letters,
        },
      },
    },
  },
});

UserSchema.set('toObject', {
  transform(doc: MongoDoc, ret: MongoDoc) {
    const retParam = ret;

    retParam.id = retParam._id;
    delete retParam._id;
    delete retParam.__v;
    delete retParam.password;
    delete retParam.active;
  },
});

/**
 * Add your
 * - pre-save hooks
 * - validations
 * - virtuals
 */

UserSchema.pre('save', function save(this: MongoDoc, next: (err?: Error) => void) {
  // only hash the password if it has been modified (or is new)
  if (this.isModified('password')) {
    this.generateHash(this.password)
      .then((hash: string) => {
        this.password = hash;
        next();
      })
      .catch((err: Error) => next(err));
  }
  else {
    next();
  }
});

/**
 * Methods
 */
UserSchema.methods.generateHash = (password: string) => (
  bcrypt.hash(password, getConfig('saltRounds'))
);

UserSchema.methods.validPassword = function validPassword(
  this: MongoDoc,
  candidatePassword: string,
) {
  return bcrypt.compare(candidatePassword, this.password);
};

/**
 * @typedef User
 */
export default mongoose.model('User', UserSchema);
