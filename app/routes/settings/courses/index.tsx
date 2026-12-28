import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useLearnActions, useMainActions, useSelector } from 'store/react';
import Button from 'components/Button';
import Modal from 'components/Modal';

import { COURSES } from 'constants/learn';
import type { LearnProgress } from 'constants/learn';
import { languageOf } from 'constants/languages';
import { LANGUAGE_NAMES } from 'constants/languages/types';
import type { LanguageName } from 'constants/languages/types';

import styles from './courses.module.scss';

// a course nobody has typed a letter of has nothing to start over
const started = ({ level, letters, finished }: LearnProgress) => (
  level > 1 || letters.length > 0 || finished === true
);

interface ResetProps {
  language: LanguageName;
  onClose: () => void;
}

// what starting over takes and what it leaves, then the one button that does it. it stays open
// on a refusal, saying so, rather than closing as though the course had gone back
const Reset = ({ language, onClose }: ResetProps) => {
  const { t } = useTranslation();
  const { processResetCourse } = useLearnActions();
  const { setGlobalMessage } = useMainActions();
  // only an account keeps a statistic, so only an account is told it stays
  const signedIn = useSelector(({ user }) => Boolean(user.email));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const reset = () => {
    setBusy(true);
    setFailed(false);

    processResetCourse(language).then(done => {
      if (done) {
        onClose();
        setGlobalMessage(t(`options.courses.done.${language}`));

        return;
      }

      setBusy(false);
      setFailed(true);
    });
  };

  return (
    <div className={styles.dialog}>
      <p className={styles.question}>{t(`options.courses.sure.${language}`)}</p>
      <p className={styles.text}>{t('options.courses.what')}</p>
      <p className={styles.text}>
        {signedIn ? `${t('options.courses.kept')} ${t('options.courses.final')}` : t('options.courses.final')}
      </p>

      {failed && <p className={styles.failed} role="alert">{t('options.courses.failed')}</p>}

      <div className={styles.actions}>
        <Button onClick={reset} isLoader={busy}>{t('options.courses.confirm')}</Button>
        <button type="button" className="link" onClick={onClose}>
          {t('options.courses.keep')}
        </button>
      </div>
    </div>
  );
};

// every course there is, how far along each one is, and the way to start one over. a course
// is the visitor's to throw away and nobody else's, which is why this is the one place a level
// goes down — and why it is a tab of its own rather than a link beside the lesson, where a
// stray click would cost weeks
const CourseOptions = () => {
  const { t } = useTranslation();
  const { progress, keyboard } = useSelector(({ learn, user }) => ({
    progress: learn.progress,
    keyboard: user.keyboard,
  }));
  const [asking, setAsking] = useState<LanguageName | null>(null);

  const current = languageOf(keyboard);

  const rows = LANGUAGE_NAMES.map(language => {
    const course = progress[language];
    const { maxLevel } = COURSES[language];

    return (
      <li key={language} className={styles.course}>
        <div className={styles.head}>
          <span className={styles.name}>{t(`options.courses.names.${language}`)}</span>
          {language === current && (
            <span className={styles.current}>{t('options.courses.current')}</span>
          )}
        </div>

        <span className={styles.state}>
          {started(course)
            ? t(course.finished ? 'options.courses.finished' : 'options.courses.level', {
              level: Math.min(course.level, maxLevel),
              max: maxLevel,
            })
            : t('options.courses.notStarted')}
        </span>

        {started(course) && (
          <Button className={styles.reset} onClick={() => setAsking(language)}>
            {t('options.courses.reset')}
          </Button>
        )}
      </li>
    );
  });

  return (
    <div className={styles.root}>
      <p className={styles.intro}>{t('options.courses.intro')}</p>

      <ul className={styles.courses}>{rows}</ul>

      {asking && (
        <Modal onClose={() => setAsking(null)} label={t('options.courses.reset')}>
          <Reset language={asking} onClose={() => setAsking(null)} />
        </Modal>
      )}
    </div>
  );
};

export default CourseOptions;
