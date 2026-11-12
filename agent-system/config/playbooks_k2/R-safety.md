# R-safety: a page that never looks broken
R-S1  One helper formats money, and numbers are always defaulted:
      const money = (n) => '$' + Number(n ?? 0).toFixed(2);
R-S2  Lists are guarded and keyed: {(items ?? []).map((i) => <Card key={i.id} item={i} />)}.
      Empty lists show a friendly line such as <p>Nothing here yet.</p>.
R-S3  The page never shows NaN, undefined, null or an error message. Wrap the app once
      (Main is the component that holds your app):
      import React, { useState } from 'react';
      class Boundary extends React.Component {
        state = { bad: false };
        static getDerivedStateFromError() { return { bad: true }; }
        render() { return this.state.bad ? <p>Something went wrong. Please try again later.</p> : this.props.children; }
      }
      export default function App() { return <Boundary><Main /></Boundary>; }
