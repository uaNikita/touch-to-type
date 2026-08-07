import { useNavigate } from 'react-router';

const Block = () => {
  const navigate = useNavigate();

  const handleStart = () => {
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
