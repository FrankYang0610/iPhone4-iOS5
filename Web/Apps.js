// Router for built-in iOS 5.1 core applications.
(() => {
  'use strict';

  function open(id, container) {
    if (id === 'phone' || id === 'contacts') return window.ClassicPhone.open(id, container);
    if (id === 'messages') return window.ClassicMessages.open(container);
    if (id === 'mail') return window.ClassicMail.open(container);
    if (id === 'notes') return window.ClassicNotes.open(container);
    if (id === 'reminders') return window.ClassicReminders.open(container);
    if (id === 'calculator') return window.ClassicCalculator.open(container);
    if (id === 'calendar') return window.ClassicCalendar.open(container);
    if (id === 'clock') return window.ClassicClock.open(container);
  }

  window.CoreApps = {
    open,
    composeMail(draft) {
      window.ClassicMail?.compose?.(draft);
    }
  };
})();
