import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { useActions } from 'store/react';
import type { UserResponse } from 'store/types';
import Logo from 'blocks/Logo';
import Loader from 'blocks/Loader';

import styles from './verify-page.module.scss';

// the two kinds of verification the server ever mints a token for
type VerificationType = 'email' | 'password-reset';

// the token pair and the verification kind arrive alongside the user, flat
interface VerifyTokenResponse extends UserResponse {
  type: VerificationType;
  refreshToken: string;
  accessToken: string;
}

const VerifyPage = () => {
  const {
    fetchJSON,
    setFetchState: setTokens,
    setData,
    logOut,
    init,
  } = useActions();

  const { search } = useLocation();

  const [response, setResponse] = useState<VerificationType | 'error' | undefined>(undefined);

  useEffect(() => {
    const token = new URLSearchParams(search.slice(1)).get('token');

    if (!token) {
      return;
    }

    fetchJSON<VerifyTokenResponse>('/auth/verify-token', {
      body: {
        token,
      },
    })
      .then(res => {
        let result: VerificationType | 'error' = 'error';

        if (res.ok) {
          const {
            type,
            refreshToken,
            accessToken,
            ...rest
          } = res.data;

          logOut();

          setTokens({
            refreshToken,
            accessToken,
            anonymousToken: null,
          });

          setData(rest);

          init();

          result = type;
        }

        setResponse(result);
      });
    // this was componentDidMount: the token is spent once, and re-running it on a
    // prop identity change would spend it again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  let content = <Loader key="loader" size="60" />;

  let text: string | undefined;

  if (response) {
    switch (response) {
      case 'email':
        text = 'your email was succesfully verified';
        break;

      case 'password-reset':
        text = 'you can use your new password from now';
        break;

      case 'error':
        text = 'but it seems that your link already exprired';
        break;

      default:
    }

    content = (
      <p key="text" className={styles.text}>
        Thank you,
        <br />
        {text}
        .
        <br />
        <Link key="link" className="buttom" to="/">
          Continue
        </Link>
      </p>
    );
  }

  return (
    <>
      <div className={styles.header}>
        <Logo />
      </div>

      {content}
    </>
  );
};

export default VerifyPage;
