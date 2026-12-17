import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { EXAM_ACCURACY, EXAM_REACH_MS, MASTERY_THRESHOLD } from 'constants/learn';
import type { ExamResult } from 'constants/learn';
import Button from 'components/Button';
import Modal from 'components/Modal';
import { useLearnActions, useSelector } from 'store/react';

import styles from './exam.module.scss';

const Card = ({ accuracy, ms, passed }: ExamResult) => {
  const { t } = useTranslation();
  const { dismissExam } = useLearnActions();

  // Enter closes it as it does the new letter's card: the hands are still on the keys
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !(e.target instanceof HTMLAnchorElement)) {
        e.preventDefault();
        dismissExam();
      }
    };

    document.addEventListener('keydown', onKeyDown);

    return () => document.removeEventListener('keydown', onKeyDown);
  }, [dismissExam]);

  // the misses first when both fell short: slowing down for the time would be the wrong advice
  const missed = accuracy < EXAM_ACCURACY
    ? t('exam.missedAccuracy', { accuracy: EXAM_ACCURACY, threshold: MASTERY_THRESHOLD })
    : t('exam.missedTime', { ms: EXAM_REACH_MS });

  const title = passed ? t('exam.passed') : t('exam.missed');

  return (
    <Modal label={title} closeButton={false} onClose={dismissExam}>
      <div className={styles.card}>
        <p className={styles.kicker}>{t('exam.kicker')}</p>
        <h2 className={styles.title}>{title}</h2>
        <p className={styles.text}>{passed ? t('exam.passedText') : missed}</p>

        <dl className={styles.facts}>
          <dt>{t('exam.accuracy')}</dt>
          <dd>{t('exam.percent', { value: accuracy })}</dd>

          {ms !== null && (
            <>
              <dt>{t('exam.reach')}</dt>
              <dd>{t('exam.ms', { value: ms })}</dd>
            </>
          )}
        </dl>

        <div className={styles.actions}>
          {passed && (
            <button type="button" className="link" onClick={dismissExam}>{t('exam.next')}</button>
          )}

          {passed
            ? <Button to="/practice" onClick={dismissExam}>{t('exam.practice')}</Button>
            : <Button onClick={dismissExam}>{t('exam.next')}</Button>}
        </div>
      </div>
    </Modal>
  );
};

// how the exam went, right after its last keystroke. it stays in the store until it is put away,
// so a visitor who leaves with it open finds it when they come back
const Exam = () => {
  const exam = useSelector(({ learn }) => learn.exam);

  return exam && <Card {...exam} />;
};

export default Exam;
