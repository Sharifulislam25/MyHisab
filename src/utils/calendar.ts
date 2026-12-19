import { buildIcs, type IcsEvent } from '@/lib/reminders';

/**
 * Opens a calendar file. On iPhone this shows the event with "Add to Calendar";
 * on desktop it downloads a .ics file that Calendar / Outlook / Google Calendar can import.
 */
export function openCalendarEvents(events: IcsEvent[], filename = 'myhisab-reminders.ics') {
  const text = buildIcs(events);
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) {
    // A data URL navigation hands the file to iOS Calendar, also from a Home Screen app.
    window.location.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(text);
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
