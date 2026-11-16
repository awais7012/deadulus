import React from 'react';
import { Box } from '@mui/material';

const Stack = ({ gap = 4, divide, children, ...props }) => (
  <Box display="flex" flexDirection="column" gap={gap} {...props}>
    {children}
    {divide && (
      <Box
        sx={{
          width: '100%',
          height: 1,
          backgroundColor: 'divider',
        }}
      />
    )}
  </Box>
);

export default Stack;
