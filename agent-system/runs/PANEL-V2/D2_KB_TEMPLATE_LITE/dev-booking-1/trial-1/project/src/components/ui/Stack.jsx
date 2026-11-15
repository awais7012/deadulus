import { Stack as MuiStack } from '@mui/material';

const Stack = ({ children, gap = 4, divide }) => {
  return (
    <MuiStack spacing={gap} divider={divide ? <Divider /> : null}>
      {children}
    </MuiStack>
  );
};

export default Stack;
