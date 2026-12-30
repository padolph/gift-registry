'use client';

import { useState } from 'react';
import { buttonStyles } from '@/components/buttonStyles';
import { signOutOtherDevicesAction } from './actions';

export function OtherDevices() {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');

  async function signOutOthers() {
    setState('busy');
    try {
      await signOutOtherDevicesAction();
      setState('done');
    } catch {
      setState('failed');
    }
  }

  return (
    <div className="grid justify-items-start gap-2">
      <button type="button" onClick={signOutOthers} disabled={state === 'busy'} className={buttonStyles.secondary}>
        Sign out my other devices
      </button>
      <p role="status" className="empty:hidden">
        {state === 'done' && 'Done. Only this device is signed in.'}
        {state === 'failed' && 'Something went wrong. Try again in a moment.'}
      </p>
    </div>
  );
}
