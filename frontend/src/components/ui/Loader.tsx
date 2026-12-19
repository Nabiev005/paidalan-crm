import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

const SRC = '/favicon.png?v=2';

/** Айланган логотип. full — бүт экранга, болбосо барактын мазмунунун ордуна */
export function Loader({ full = false }: { full?: boolean }) {
  const { t } = useTranslation();
  const coin = useRef<HTMLDivElement>(null);

  // Айлануу барак ачылган учурдан эсептелет: бир жүктөгүч экинчисине алмашканда секирбейт
  useLayoutEffect(() => {
    coin.current?.getAnimations?.().forEach((a) => {
      a.startTime = 0;
    });
  }, []);

  return (
    <div className={`loader ${full ? 'loader-full' : ''}`} role="status" aria-label={t('common.loading')}>
      <div className="loader-coin" ref={coin}>
        <img src={SRC} alt="" />
        <img src={SRC} alt="" />
      </div>
    </div>
  );
}
