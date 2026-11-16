import { Icon } from '@/components/ui';

const EmptyState = ({ title, description, action }) => (
  <Stack gap={4} align="center">
    <Icon name="empty" size={40} />
    <h3>{title}</h3>
    <p>{description}</p>
    {action && <Button>{action}</Button>}
  </Stack>
);

export default EmptyState;
