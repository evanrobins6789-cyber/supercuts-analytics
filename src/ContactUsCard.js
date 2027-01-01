import React from 'react';
import { STORE_CODE_TO_NAME } from './storeDirectory';
import { contactDay } from './contactUs';

const fmtDay = d => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '');

// One Contact Us form, shown among a store's reviews. Email and phone are only
// in the record for people who follow up (contactUs.js CONTACT_ROLES).
export default function ContactUsCard({ form, showStore }) {
  return (
    <div className="review-card cu-card">
      <div className="review-card-head">
        <span className="cu-badge">✉ Contact Us</span>
        {showStore && <b className="cu-store">{STORE_CODE_TO_NAME[form.code] || form.code}</b>}
        <span className="review-user">{form.name || 'No name given'}</span>
        <span className="review-date">{fmtDay(contactDay(form))}</span>
      </div>
      <p className="review-message cu-message">{form.comments || 'No comment written.'}</p>
      {(form.stylist || form.ticket) && (
        <p className="cu-meta">{form.stylist && <>Stylist, as the customer typed it: <b>{form.stylist}</b></>}{form.stylist && form.ticket && ' · '}{form.ticket && <>Ticket {form.ticket}</>}</p>
      )}
      {(form.email || form.phone) && (
        <p className="cu-contact">
          {form.phone && <a href={`tel:${form.phone.replace(/[^\d+]/g, '')}`}>📞 {form.phone}</a>}
          {form.email && <a href={`mailto:${encodeURIComponent(form.email).replace(/%40/g, '@')}`}>✉ {form.email}</a>}
        </p>
      )}
    </div>
  );
}
