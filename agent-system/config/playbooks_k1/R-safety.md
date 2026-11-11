# R-safety: never show a broken page
R-S1  RULE: Format every price or number through one helper and never call toFixed on a raw value.
      const money = (n) => '$' + Number(n ?? 0).toFixed(2);
      WHY: Cannot read properties of undefined (reading 'toFixed') crashed carts.
      DON'T: item.price.toFixed(2)
R-S2  RULE: Never show NaN, undefined, null or [object Object]. Default missing values.
      const qty = Number(item.qty) || 1;
R-S3  RULE: Guard lists and give each item a key.
      {(items ?? []).map((i) => <Card key={i.id} item={i} />)}
      Show a friendly message when a list is empty: <p>Nothing here yet.</p>
R-S4  RULE: Never show a raw error or stack trace to the user. Wrap the app once:
      class ErrorBoundary extends React.Component {
        state = { failed: false };
        static getDerivedStateFromError() { return { failed: true }; }
        render() { return this.state.failed
          ? <p>Something went wrong. We are looking into it, please try again later.</p>
          : this.props.children; }
      }
      export default function App() { return <ErrorBoundary><Main /></ErrorBoundary>; }
      (import React from 'react' when you use React.Component)
      CHECK: the page text never contains NaN, undefined, null or an error message.
