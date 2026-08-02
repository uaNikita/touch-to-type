import { PureComponent } from 'react';
import type { ElementType } from 'react';

import { getHiddenCharacters, convertTextToHtml } from 'utils';

interface PureStringProps {
  string?: string;
  // render spaces as middots and line breaks as a ↵ glyph
  hiddenChars?: boolean;
  // turn line breaks into <br />
  html?: boolean;
  tag?: ElementType;
  className?: string;
}

class Block extends PureComponent<PureStringProps> {
  render() {
    const {
      props: {
        string,
        hiddenChars,
        html,
        tag,
        ...rest
      },
    } = this;

    // eslint-disable-next-line no-underscore-dangle
    let __html = '';

    if (string) {
      if (hiddenChars) {
        __html = getHiddenCharacters(string);
      }
      else if (html) {
        __html = convertTextToHtml(string);
      }
      else {
        __html = string;
      }
    }

    const Tag = tag || 'span';

    return <Tag dangerouslySetInnerHTML={{ __html }} {...rest} />;
  }
}

export default Block;
