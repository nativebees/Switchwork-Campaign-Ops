import { useRef, useState, type KeyboardEvent } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock3 } from 'lucide-react';
import { flightLabels, getReadiness, localDate, REGIONAL_EVENT } from './readiness';
import { DEMO_NOW, type Campaign, type Market } from './types';
import './calendar.css';

interface Flight {
  id: string;
  day: string;
  name: string;
  region: string;
  time: string;
  status: string;
  campaign?: Campaign;
  market?: Market;
}

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const monthFormatter = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
const demoDay = DEMO_NOW.slice(0, 10);
const asDate = (day: string) => new Date(day + 'T12:00:00Z');
const isoDay = (date: Date) => date.toISOString().slice(0, 10);

function calendarRecords(campaigns: Campaign[]): Flight[] {
  const records: Flight[] = [];
  for (const campaign of campaigns) {
    const readiness = getReadiness(campaign);
    const scheduled = campaign.markets.filter((market) => Number.isFinite(Date.parse(market.flightUTC)));
    if (!scheduled.length && /^\d{4}-\d{2}-\d{2}$/.test(campaign.brief.requestedLaunch)) {
      records.push({
        id: campaign.id,
        day: campaign.brief.requestedLaunch,
        campaign,
        name: campaign.name,
        region: 'Brief',
        time: 'Time pending',
        status: campaign.stage,
      });
    }
    for (const market of scheduled) {
      const regionStatus = readiness.markets.find((item) => item.region === market.region)!.status;
      const time = new Intl.DateTimeFormat('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
        timeZone: market.timezone,
      }).format(new Date(market.flightUTC));
      records.push({
        id: campaign.id + '-' + market.region,
        day: localDate(market.flightUTC, market.timezone),
        campaign,
        market,
        name: campaign.name,
        region: market.region,
        time,
        status: campaign.assets.length ? regionStatus : campaign.stage,
      });
    }
  }
  records.push({
    id: 'summit',
    day: REGIONAL_EVENT.date,
    name: REGIONAL_EVENT.name,
    region: 'US + DE',
    time: 'All day',
    status: 'Reserved',
  });
  return records.sort((a, b) => a.day.localeCompare(b.day) || a.time.localeCompare(b.time) || a.id.localeCompare(b.id));
}

function calendarCells(month: string) {
  const first = asDate(month + '-01');
  const start = new Date(first);
  start.setUTCDate(start.getUTCDate() - ((first.getUTCDay() + 6) % 7));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0, 12));
  const weeks = Math.ceil((((first.getUTCDay() + 6) % 7) + last.getUTCDate()) / 7);
  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const cell = new Date(start);
      cell.setUTCDate(start.getUTCDate() + 7 * week + day);
      return isoDay(cell);
    }),
  );
}

function SlotDetail({ flight, onOpen }: { flight: Flight; onOpen: (c: Campaign) => void }) {
  const campaign = flight.campaign;
  return (
    <div className="sc-slot-row">
      <span className={'sc-region' + (!campaign ? ' sc-summit' : '')}>{flight.region}</span>
      <div className="sc-slot-body">
        {campaign ? (
          <button type="button" className="sc-record-link" onClick={() => onOpen(campaign)}>
            {flight.name}
          </button>
        ) : (
          <strong>{flight.name}</strong>
        )}
        <span>
          {campaign
            ? campaign.owner + ' · ' + campaign.stage + ' · ' + campaign.id + ' · r' + campaign.revision
            : 'Regional event · Both field teams reserved'}
        </span>
      </div>
      <div className="sc-slot-time">
        <span>{flight.market ? flightLabels(flight.market).local : flight.time}</span>
        <span>{flight.status}</span>
      </div>
    </div>
  );
}

export function Calendar({ campaigns, onOpen }: { campaigns: Campaign[]; onOpen: (c: Campaign) => void }) {
  const records = calendarRecords(campaigns);
  const initial = records.find((record) => record.campaign === campaigns[0])?.day || demoDay;
  const [selected, setSelected] = useState(initial);
  const [month, setMonth] = useState(initial.slice(0, 7));
  const dayButtons = useRef(new Map<string, HTMLButtonElement>());
  const cells = calendarCells(month);
  const monthItems = records.filter((item) => item.day.startsWith(month));
  const selectedItems = monthItems.filter((item) => item.day === selected);
  const monthDates = [...new Set(monthItems.map((item) => item.day))];
  const title = monthFormatter.format(asDate(month + '-01'));
  function choose(day: string) {
    setSelected(day);
    setMonth(day.slice(0, 7));
  }
  function moveMonth(offset: number) {
    const date = asDate(month + '-01');
    date.setUTCMonth(date.getUTCMonth() + offset);
    const next = isoDay(date).slice(0, 7);
    choose(records.find((item) => item.day.startsWith(next))?.day || next + '-01');
  }
  function keyDay(event: KeyboardEvent<HTMLButtonElement>, day: string) {
    const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    const date = asDate(day);
    date.setUTCDate(date.getUTCDate() + offset);
    const next = isoDay(date);
    choose(next);
    requestAnimationFrame(() => dayButtons.current.get(next)?.focus());
  }
  const unscheduled = campaigns.filter((campaign) => !records.some((record) => record.campaign === campaign));
  return (
    <section className="sy-calendar" aria-label="Launch calendar">
      <div className="sc-toolbar">
        <div>
          <h3 aria-live="polite">{title}</h3>
          <span>Flights shown in market-local time</span>
        </div>
        <div className="sc-month-nav">
          <button type="button" className="sc-today" onClick={() => choose(demoDay)}>
            Today
          </button>
          <button type="button" aria-label="Previous month" onClick={() => moveMonth(-1)}>
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Next month" onClick={() => moveMonth(1)}>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="sc-wide">
        <table className="sc-month" aria-label={title + ' regional flight calendar'}>
          <thead>
            <tr>
              {days.map((day) => (
                <th key={day} scope="col">
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cells.map((week) => (
              <tr key={week[0]}>
                {week.map((day) => (
                  <td key={day} className={(day === selected ? 'selected ' : '') + (!day.startsWith(month) ? 'outside' : '')}>
                    {day.startsWith(month) ? (
                      <>
                        <button
                          type="button"
                          className={'sc-day' + (day === demoDay ? ' today' : '')}
                          aria-label={dayFormatter.format(asDate(day))}
                          aria-pressed={day === selected}
                          aria-current={day === demoDay ? 'date' : undefined}
                          tabIndex={day === selected ? 0 : -1}
                          ref={(element) => {
                            if (element) dayButtons.current.set(day, element);
                            else dayButtons.current.delete(day);
                          }}
                          onKeyDown={(event) => keyDay(event, day)}
                          onClick={() => choose(day)}
                        >
                          {Number(day.slice(-2))}
                        </button>
                        {monthItems
                          .filter((item) => item.day === day)
                          .map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              className={'sc-flight ' + (item.campaign ? item.status.toLowerCase().replaceAll(' ', '-') : 'summit')}
                              title={item.name + ' · ' + item.region + ' · ' + item.time + ' · ' + item.status}
                              aria-label={`${item.name}, ${item.region}, ${day}, ${item.time}, ${item.status}`}
                              onClick={() => {
                                choose(day);
                                if (item.campaign) onOpen(item.campaign);
                              }}
                            >
                              <span>{item.name}</span>
                              <small>
                                {item.region} · {item.time}
                              </small>
                            </button>
                          ))}
                      </>
                    ) : (
                      <span aria-hidden="true" className="sc-day">
                        {Number(day.slice(-2))}
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="sc-agenda">
          <h4>
            <CalendarDays size={16} aria-hidden="true" />
            {dayFormatter.format(asDate(selected))}
          </h4>
          {selectedItems.length ? (
            selectedItems.map((item) => <SlotDetail key={item.id} flight={item} onOpen={onOpen} />)
          ) : (
            <p>No flights scheduled for this day.</p>
          )}
        </div>
      </div>
      <div className="sc-mobile" aria-label="Monthly flight agenda">
        {monthDates.map((date) => (
          <div className="sc-agenda" key={date}>
            <h4>
              <CalendarDays size={16} aria-hidden="true" />
              {dayFormatter.format(asDate(date))}
            </h4>
            {monthItems
              .filter((item) => item.day === date)
              .map((item) => (
                <SlotDetail key={item.id} flight={item} onOpen={onOpen} />
              ))}
          </div>
        ))}
        {!monthDates.length && (
          <div className="sc-empty">
            <CalendarDays size={22} aria-hidden="true" />
            No flights scheduled this month.
          </div>
        )}
      </div>
      {unscheduled.length > 0 && (
        <div className="sc-agenda">
          <h4>
            <Clock3 size={16} aria-hidden="true" />
            Unscheduled briefs
          </h4>
          {unscheduled.map((campaign) => (
            <SlotDetail
              key={campaign.id}
              flight={{
                id: campaign.id,
                day: '',
                name: campaign.name,
                campaign,
                region: 'Brief',
                time: 'Date pending',
                status: campaign.stage,
              }}
              onOpen={onOpen}
            />
          ))}
        </div>
      )}
    </section>
  );
}
