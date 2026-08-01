import { connect } from 'react-redux';
import { FormProvider } from 'react-hook-form';
import _ from 'lodash';

import { processSetSettings } from 'ReduxUtils/reducers/user';

import Field from 'Blocks/Form/Field';
import useAppForm from 'Blocks/Form/useAppForm';
import setServerErrors from 'Blocks/Form/setServerErrors';
import RenderField from 'Blocks/RenderField/component';

import { validateField } from 'Utils/validation';

// a profile field is a one-input form of its own: it saves on blur rather than through a
// submit button, which is why each one gets its own store connection and its own form
const createAsyncField = ({ name, ...rest }) => {
  const validate = values => ({
    ...validateField(name, values[name]),
  });

  const Block = ({ setSettings, initialValues }) => {
    const methods = useAppForm(validate, { defaultValues: initialValues });

    const { handleSubmit, setError } = methods;

    const submit = values => {
      const settings = { ...values };

      settings[name] = _.trim(settings[name]);

      let result = false;

      if (initialValues[name] !== settings[name]) {
        result = setSettings(settings)
          .then(res => {
            if (res.data && res.data.errors) {
              setServerErrors(setError, res.data.errors);
            }
          });
      }

      return result;
    };

    const fieldProps = {
      name,
      onBlur: handleSubmit(submit),
      component: RenderField,
      loader: true,
      ...rest,
    };

    if (!fieldProps.label) {
      fieldProps.label = _.upperFirst(name);
    }

    return (
      <FormProvider {...methods}>
        <form onSubmit={handleSubmit(submit)}>
          <Field {...fieldProps} />
        </form>
      </FormProvider>
    );
  };

  const mapStateToProps = state => {
    const result = {
      initialValues: {},
    };

    result.initialValues[name] = state.getIn(['user', name]);

    return result;
  };

  const mapDispatchToProps = dispatch => ({
    setSettings: (...args) => dispatch(processSetSettings(...args)),
  });

  const ConnectedBlock = connect(
    mapStateToProps,
    mapDispatchToProps,
  )(Block);

  return <ConnectedBlock key={name} />;
};

export default createAsyncField;
