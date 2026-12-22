// what the two messages say, in each language the interface is written in. the templates are
// markup with a hole for every sentence, and the html and the plain half read the same words —
// so a sentence changed here is changed in both, which two copies per language could not promise

import { site } from '../../constants/site.ts';

import type { Locale } from '../../utils/locale.ts';
import type { EmailTemplates } from '../types.mts';

interface Message {
  subject: string;

  // the <title> and the preheader — see `page` in index.mts
  title: string;

  heading: string;
  lead: string;
  button: string;

  // the closing line, which only the verification has
  note?: string;
}

interface Common {
  footer: string;
  expires: string;
  paste: string;
}

type Words = Record<keyof EmailTemplates, Message> & { common: Common };

const WORDS: Record<Locale, Words> = {
  en: {
    common: {
      footer: `You are getting this because this address is used for an account at ${site}.`,
      expires: 'The link works for an hour.',
      paste: 'If the button does nothing, paste this into your browser:',
    },
    emailVerification: {
      subject: 'Confirm your email address',
      title: 'One link and your account is ready',
      heading: 'Confirm your email address',
      lead: 'One link and the account is yours. Signing in won\'t go through until this address is confirmed, so this is the last step rather than a formality.',
      button: 'Verify your email address',
      note: 'If you didn\'t sign up, ignore this. The account stays unconfirmed, and unconfirmed means nobody can sign in to it.',
    },
    passwordReset: {
      subject: 'Reset your password',
      title: 'Pick a new password and you are back in',
      heading: 'Choose a new password',
      lead: 'Someone asked to reset the password for this account. If that wasn\'t you, ignore this message — nothing changes until the link is used, and the password you have still works.',
      button: 'Choose a new password',
    },
  },
  ru: {
    common: {
      footer: `Вы получили это письмо, потому что этот адрес привязан к аккаунту в ${site}.`,
      expires: 'Ссылка действует час.',
      paste: 'Если кнопка не срабатывает, вставьте ссылку в адресную строку браузера:',
    },
    emailVerification: {
      subject: 'Подтвердите адрес почты',
      title: 'Одна ссылка — и аккаунт готов',
      heading: 'Подтвердите адрес почты',
      lead: 'Одна ссылка — и аккаунт ваш. Пока адрес не подтверждён, войти не получится, так что это последний шаг, а не формальность.',
      button: 'Подтвердить адрес',
      note: 'Если вы не регистрировались, просто не обращайте внимания на это письмо. Аккаунт останется неподтверждённым, а в неподтверждённый аккаунт никто не войдёт.',
    },
    passwordReset: {
      subject: 'Сброс пароля',
      title: 'Новый пароль — и можно снова входить',
      heading: 'Придумайте новый пароль',
      lead: 'Кто-то попросил сбросить пароль от этого аккаунта. Если это были не вы, просто не обращайте внимания на письмо: пока по ссылке не перешли, ничего не меняется, и нынешний пароль работает как прежде.',
      button: 'Задать новый пароль',
    },
  },
  de: {
    common: {
      footer: `Du bekommst diese E-Mail, weil diese Adresse zu einem Konto bei ${site} gehört.`,
      expires: 'Der Link gilt eine Stunde.',
      paste: 'Wenn der Button nichts tut, kopiere diesen Link in deinen Browser:',
    },
    emailVerification: {
      subject: 'Bestätige deine E-Mail-Adresse',
      title: 'Ein Link, und dein Konto ist bereit',
      heading: 'Bestätige deine E-Mail-Adresse',
      lead: 'Ein Link, und das Konto gehört dir. Anmelden kannst du dich erst, wenn diese Adresse bestätigt ist, das hier ist also der letzte Schritt und keine Formalität.',
      button: 'E-Mail-Adresse bestätigen',
      note: 'Wenn du dich nicht registriert hast, ignoriere diese E-Mail. Das Konto bleibt unbestätigt, und in ein unbestätigtes Konto kann sich niemand anmelden.',
    },
    passwordReset: {
      subject: 'Setz dein Passwort zurück',
      title: 'Ein neues Passwort, und du bist wieder drin',
      heading: 'Wähle ein neues Passwort',
      lead: 'Jemand hat darum gebeten, das Passwort für dieses Konto zurückzusetzen. Warst du das nicht, ignoriere diese Nachricht — solange der Link nicht benutzt wird, ändert sich nichts, und dein jetziges Passwort funktioniert weiter.',
      button: 'Neues Passwort wählen',
    },
  },
};

export const wordsFor = (locale: Locale, message: keyof EmailTemplates) => ({
  ...WORDS[locale].common,
  ...WORDS[locale][message],
});
