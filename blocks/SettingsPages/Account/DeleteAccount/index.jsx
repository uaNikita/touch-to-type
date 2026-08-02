import { Component } from 'react';

import Modal from 'Blocks/Modal';
import DeleteAccountModal from './DeleteAccountModal';

import styles from './delete-account.module.scss';

class DeleteAccount extends Component {
  state = {
    modal: false,
  };

  handleClickButton = () => (
    this.setState({
      modal: true,
    })
  );

  handlerCloseModal = () => (
    this.setState({
      modal: false,
    })
  );

  render() {
    const {
      state: {
        modal,
      },
    } = this;

    return (
      <div>
        <h3 className={styles.title}>
          Delete Account
        </h3>

        <button
          type="button"
          className="button"
          onClick={this.handleClickButton}
        >
          Delete account
        </button>

        {modal && (
          <Modal onClose={this.handlerCloseModal}>
            <DeleteAccountModal />
          </Modal>
        )}
      </div>
    );
  }
}

export default DeleteAccount;
