import { Component } from 'react';

import Button from 'components/Button';
import Modal from 'components/Modal';
import DeleteAccountModal from './DeleteAccountModal';

import styles from './delete-account.module.scss';

interface DeleteAccountState {
  modal: boolean;
}

class DeleteAccount extends Component<object, DeleteAccountState> {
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

        <Button onClick={this.handleClickButton}>
          Delete account
        </Button>

        {modal && (
          <Modal onClose={this.handlerCloseModal} label="Delete account">
            <DeleteAccountModal />
          </Modal>
        )}
      </div>
    );
  }
}

export default DeleteAccount;
