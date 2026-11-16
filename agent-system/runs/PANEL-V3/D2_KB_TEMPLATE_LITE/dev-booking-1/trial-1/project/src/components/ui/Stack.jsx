import { Stack as BaseStack } from '@/components/ui';

const Stack = ({ gap = 4, divide, children, ...rest }) => {
  return (
    <BaseStack gap={gap} divide={divide} {...rest}>
      {children}
    </BaseStack>
  );
};

export default Stack;
