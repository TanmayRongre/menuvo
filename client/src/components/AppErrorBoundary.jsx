import React from 'react';
import menuvoLogoPrimary from '../assets/menuvo-logo-primary.svg';

export class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-ink-50 px-5 py-12">
          <section className="card w-full max-w-md p-7 text-center sm:p-9" role="alert">
            <img src={menuvoLogoPrimary} alt="Menuvo" className="mx-auto h-8 w-auto" />
            <h1 className="mt-6 text-2xl font-bold tracking-tight text-ink-900">That didn’t load right</h1>
            <p className="mt-2 text-sm leading-6 text-ink-600">A page error stopped Menuvo from loading. You can try opening the page again.</p>
            <button type="button" className="button-primary mt-6 w-full" onClick={() => window.location.reload()}>Reload page</button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}
