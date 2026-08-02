import { useNavigate } from 'react-router-dom';

import { useActions } from 'ReduxUtils/react';

const Block = () => {
  const { processSetUserSettings } = useActions();

  const navigate = useNavigate();

  const handleStart = () => {
    processSetUserSettings({ mode: 'game' });

    navigate('/game');
  };

  return (
    <button
      type="button"
      className="button"
      onClick={handleStart}
    >
      Start
    </button>
  );
};

export default Block;
