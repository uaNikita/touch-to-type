import { useNavigate } from 'react-router-dom';

const Block = ({ start }) => {
  const navigate = useNavigate();

  const handleStart = () => {
    start();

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
