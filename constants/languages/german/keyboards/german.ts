import { layout } from '../../board';

// QWERTZ as windows ships it for germany and austria, on the 54 keys every layout here shares. a
// german board has one key more, < > | left of y, which is missing here, and # ' sits where the
// others have \ — above Enter rather than beside it. neither types anything the course teaches, and
// the mac's german layout puts every key it does teach in the same place
export default layout([
  ['^1234567890ß´', '°!"§$%&/()=?`'],
  ['qwertzuiopü+#', 'QWERTZUIOPÜ*\''],
  ['asdfghjklöä', 'ASDFGHJKLÖÄ'],
  ['yxcvbnm,.-', 'YXCVBNM;:_'],
]);
