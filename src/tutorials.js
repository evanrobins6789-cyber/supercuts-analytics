// Page tutorials: what each tab's pop-up walks through (src/Popups.js).
// One entry per tab name. Each step: { title, body, at, roles, only }
//   at     CSS selector(s) to highlight; the first one on screen wins. With
//          nothing found, the step shows in the middle of the screen.
//   roles  only for these roles (default: everyone who can open the tab)
//   only   skip the step when `at` isn't on the page (for things that come
//          and go, or that some logins don't have)
// When a tab changes, change its steps here too.
const OWNER = ['owner'];
const DLS = ['owner', 'district_leader'];

const DATES = { at: '.date-range-bar', title: 'Pick your dates', body: 'Everything on this page follows these dates. Leave them blank to see this month so far.' };
const BY_DL = { at: '.dl-list', title: 'Open a store', body: 'Tap a District Leader to see their stores, then tap a store to see each person who works there.' };

export const TUTORIALS = {
  Homepage: [
    { at: '.tab-menu-btn', title: 'Getting around', body: 'Tap this button to see every page you can open. Tap the ☆ next to a page to keep it at the top of your screen.' },
    { at: '.pay-tracker', only: true, title: 'Pay tracker', body: 'One person’s TSTH, bonus and pay for the pay period. Use the menu on the card to look at someone else.', roles: OWNER },
    { at: '.homepage-main .homepage-section:nth-child(1)', title: 'News and updates', body: 'The latest company news. Tap a post to read all of it and open its attachments.' },
    { at: '.homepage-main .homepage-section:nth-child(2)', title: 'Upcoming events', body: 'Classes, events and important dates, with a calendar underneath.' },
    { at: '.homepage-main .homepage-section:nth-child(3) .ledger-head-row', title: 'Leaderboards', body: 'See who’s leading. Switch between stores and employees, or between the past 7 days and this month.' },
    { at: '.homepage-spotlight', title: 'Shoutouts', body: '5-star reviews that name one of our stylists. When a guest names you, a pop-up here will tell you.' },
    { at: '.maintenance-widget', title: 'Maintenance requests', body: 'Something broken at the salon? Pick the store, type what’s wrong and send it in.', roles: [...DLS, 'manager'] },
    { at: '.friends-widget', title: 'Friends with Scissors', body: 'Know someone who’d be great here? Refer them and earn $500. Fill in your details and theirs, and it goes to leadership.' },
    { at: '.pop-again button', title: 'See a tutorial again', body: 'Every page has its own short tutorial. Tap this button any time to go through it again.' },
  ],
  'My Numbers': [
    { at: '.pay-period-picker', title: 'Pick a pay period', body: 'Jump to this pay period or the last one, or choose your own dates. Pay periods run the 1st to the 15th, and the 16th to the end of the month.' },
    { at: '.pay-explainer', title: 'Your bonus', body: 'TSTH is your total sales divided by your hours. This shows your goal, how close you are, and what would help you earn more.' },
    { at: '.ledger-scroll', title: 'Your numbers by store', body: 'Hours, haircuts, sales and tips, split by each store you worked at.' },
    { at: '.my-numbers-picker-row', only: true, title: 'Look at anyone', body: 'Choose an employee to see what their own My Numbers page shows.', roles: OWNER },
  ],
  News: [
    { at: '.news-tile-grid', title: 'All the news', body: 'Every company update, sorted into groups. Tap a post to open it.' },
    { title: 'Posts that need a check', body: 'Some posts have a box at the bottom to confirm you’ve read them. Check it so leadership knows you’re up to date.' },
  ],
  HSA: [
    { at: '.tab-content .text-input, .tab-content input', title: 'Find a class', body: 'Search by class or location, or use the buttons to sort by date or class type.' },
    { at: '.hsa-class-card', title: 'Sign up', body: 'Each card shows the class details and who’s going. Sign up on the card. You can edit or remove your own sign-up later.' },
    { at: '.hsa-owner-tools', only: true, title: 'Add a class', body: 'Add a new class to the schedule here.', roles: OWNER },
  ],
  Overview: [
    DATES,
    { at: '.summary-grid', title: 'The big numbers', body: 'Green or red under a number shows the change from the same dates last year. Tap any number to rank stores by it.' },
    { at: '.leaderboard-grid', title: 'Rankings', body: 'Who’s highest and lowest for the number you tapped. Use the buttons above to switch between stores and employees.' },
    { at: '.dl-list .dl-card', title: 'Open a store', body: 'Tap a store to see its people and a full snapshot: goals, reviews, coaching and more.' },
    { at: '.dl-list .dl-card', title: 'Start a visit', body: 'With a store open, you can start a Shear Check or Salon Visit Report for it. You can also tap FOCUS next to a stylist to make them a Focus Stylist.', roles: DLS },
  ],
  'Focus Stores': [
    { at: '.fs-add', title: 'Add a store', body: 'Pick a store for leadership to focus on. Its 90 days start from there.' },
    { at: '.fs-store', title: 'Track it', body: 'The goal is to hit the monthly Sales goal 3 months in a row. Open a store to see its progress and each person’s checklist.' },
  ],
  'Focus Stylist': [
    { at: '.focus-month-bar', title: 'Pick the month', body: 'Focus Stylists are chosen month by month. Look back at earlier months here.' },
    { at: '.dl-list', title: 'Goals and progress', body: 'Each Focus Stylist’s TSTH and cuts-per-hour goals, next to how they’re doing.' },
    { title: 'Choose a stylist', body: 'To add someone, go to the Overview page, open a store and tap FOCUS next to their name.', roles: DLS },
  ],
  'Shear Check': [
    { at: '.tab-content .view-toggle', title: 'Find your way around', body: 'Start a new visit, see the summary and scoreboard, or open past visits.', roles: DLS },
    { title: 'Fill one out', body: 'Pick the store and answer each item Yes, No or N/A. Add notes and photos as you go, then save and email it.', roles: DLS },
    { at: '.scs-dls', only: true, title: 'By District Leader', body: 'Tap a District Leader to see only their stores.', roles: DLS },
    { title: 'Your store’s results', body: 'Every visit to your store: the score, each answer, your District Leader’s notes, photos and what to follow up on.', roles: ['manager'] },
  ],
  Worksheets: [
    { at: '.tab-content .view-toggle', title: 'Fill out or look back', body: 'Start a new sheet, or open Saved to see ones already filled out.' },
    { at: '.ws-cat', title: 'Choose a sheet', body: 'Pick the form you need, then the store. The store’s numbers and goals fill in for you.' },
    { title: 'Photos and sending', body: 'Add photos to most sections. When you’re done, submit it to send it by email. A copy stays under Saved.' },
  ],
  'Comb Coaching': [
    { at: '.comb-hero-btns, .comb-big', title: 'Start a form', body: 'After a coaching conversation, tap the Blue or Red Comb Form and fill it out.' },
    { at: '.comb-requests', only: true, title: 'Forms to fill out', body: 'When a review complains about the quality of a cut, it shows up here. Tap the button and the review is filled in for you.' },
    { at: '.comb-kpis', only: true, title: 'What’s been coached', body: 'A summary of every form: what they were about, where they came from, and who has more than one.' },
    { at: '.comb-gold', only: true, title: 'Gold Combs', body: 'Great reviews marked with a Gold Comb on the Reviews page. Shout these stylists out.' },
  ],
  DL: [
    DATES,
    { at: '.tab-content .view-toggle', title: 'Two views', body: 'Full Stats shows every store’s numbers. Managers compares the store managers.' },
    { at: '.dl-list .dl-card', title: 'Each District Leader', body: 'Their totals, and progress toward the milestone. Tap one to see their stores.' },
  ],
  'Team TSTH': [
    { at: '.pay-period-picker', title: 'Pick a pay period', body: 'See this pay period, the last one, or your own dates.' },
    { at: '.bonus-heat-bar', only: true, title: 'Who’s bonusing', body: 'How many people are bonusing, close to it, or further under.' },
    { at: '.team-tsth-grid', title: 'Open a store', body: 'Tap a store to see everyone there, highest TSTH first. Tap a name to see what their My Numbers page shows them.' },
  ],
  Scheduling: [
    { at: '.sched-controls', title: 'Pick dates', body: 'Choose the dates you want to look at or plan for.' },
    { at: '.sched-cards', title: 'The quick read', body: 'Busy % is how much of the team’s time is spent on guests. Lost guests are ones who cancelled, didn’t show or walked out.' },
    { at: '.sched-table-wrap', title: 'Tips for each store', body: 'Where to cut hours to protect TSTH and where to add hours to grow sales. Cuts never leave anyone working alone. Tap a store for the details.' },
  ],
  Retail: [
    DATES,
    { at: '.tab-content .view-toggle', title: 'Change the view', body: 'Group stores by District Leader, list them all, or tap Products to see what’s selling.' },
    { ...BY_DL, title: 'Sales and goals', body: 'Retail sales, bottles and progress toward goal. Tap a District Leader for their stores, then a store for its people.' },
  ],
  'Color Sales': [
    DATES,
    { at: '.tab-content .view-toggle', title: 'Change the view', body: 'Group stores by District Leader, or list them all.' },
    { ...BY_DL, title: 'Color and goals', body: 'Color sales next to goal and last month. Retail Attach % is how often color guests also bought product.' },
  ],
  'Signature Service': [
    DATES,
    { at: '.tab-content .view-toggle', title: 'Change the view', body: 'Group stores by District Leader, or list them all.' },
    { ...BY_DL, title: 'Services and goals', body: 'How many Signature Services each store has done, next to its goal. Tap to see the stores, then the people.' },
  ],
  'Gift Cards': [
    DATES,
    { ...BY_DL, title: 'Sales and goals', body: 'Gift card sales and progress toward goal. Tap down to a store to see who sold them.' },
  ],
  Coupons: [
    { at: '.date-range-bar', title: 'Pick dates and an ad', body: 'See all ads together, or one at a time.' },
    { at: '.summary-grid', title: 'What people did', body: 'How many people opened a coupon page, signed up by email or tapped Book Now.' },
    { at: '.coupon-chart-grid', title: 'Day by day, and where from', body: 'Visits by day, and which site or ad sent them.' },
  ],
  Budgets: [
    { at: '.section-hint', title: 'How budgets work', body: 'Budgets reset on the 1st and the 16th, based on the half month before. They don’t change in between.' },
    { at: '.dl-list, .ledger-scroll', title: 'Your budget', body: 'What each store can spend this period on retail, supplies and Signature Service products.' },
  ],
  Reviews: [
    { at: '.cu-filter', title: 'Contact Us messages', body: 'What guests sent through the form on supercuts.com. They don’t change your rating.' },
    { at: '.rv-top', title: 'Your rating', body: 'The overall rating and how many reviews are positive or negative. Tap Positive or Negative to see only those.' },
    { at: '.rv-breakdown', title: 'What guests mention', body: 'Negative reviews sorted by what they’re about. Tap a group to read them.' },
    { at: '.dl-list', title: 'Read by store', body: 'Open a store to read its reviews. Add a note to say how you followed up, or give a great one a Gold Comb.' },
  ],
  Employees: [
    DATES,
    { at: '.emp-avg', only: true, title: 'The average', body: 'What a typical employee does, so you can compare.' },
    { at: '.sort-select', title: 'Sort the list', body: 'Choose what to rank people by. You can also search by name or store.' },
    { at: '.sixty-cta', only: true, title: 'New stylists', body: 'A shortcut to everyone in their first 60 days.' },
  ],
  '60 Day Stylists': [
    { at: '.sixty-kpis', title: 'New stylists at a glance', body: 'How everyone in their first 60 days is doing. Tap the red box to see who hasn’t done or signed up for an HSA or Day 6 class.' },
    { at: '.sixty-table', title: 'Open a stylist', body: 'Tap a name to compare them with the average stylist in their state.' },
  ],
  Weekly: [
    { at: '.summary-grid', title: 'Choose a number', body: 'Tap one and the table below compares it with last year.' },
    { at: '.tab-content .view-toggle', title: 'Change the view', body: 'Go week by week or month by month, for everyone together or by District Leader.' },
  ],
  "Tillie's Nest": [
    { at: '.points-header-card', title: 'Your points', body: 'How many points you have. 1 point is worth $1.' },
    { at: '.rewards-grid', title: 'Spend them', body: 'Tap an amount to trade your points for it. Gray amounts need more points.' },
  ],
  Goals: [
    { at: '.monthly-goals-table', title: 'Monthly goals', body: 'Each store’s goals for the month. Type in a box and click out of it to save. Sales and Milestone goals are set by leadership.', roles: ['district_leader'] },
    { at: '.monthly-goals-table', title: 'Monthly goals', body: 'Each store’s goals for the month. Type in a box and click out of it to save.', roles: OWNER },
    { at: '.monthly-goals-table', title: 'Your goals', body: 'Your store’s goals for the month. Your District Leader sets them, so you can’t change them here.', roles: ['manager'] },
    { at: '.mg-bump-row', only: true, title: 'Set Sales goals quickly', body: 'Use the + buttons to set every store’s Sales goal from last month’s sales.', roles: OWNER },
    { at: '.mg-finalize-btn', only: true, title: 'Send them out', body: 'Finalize emails each District Leader their goals. Send yourself a test first.', roles: OWNER },
  ],
  Leases: [
    { at: '.lease-upcoming-list', only: true, title: 'Dates to watch', body: 'Leases ending soon and other important dates. Tap one to open it.' },
    { at: '.lease-store-grid', title: 'Each store’s lease', body: 'Tap a store for its terms, dates, notes and documents.' },
    { at: '.lease-stores-head', title: 'Add documents', body: 'Upload lease files for many stores at once, or scan the documents for dates.' },
  ],
  Utilities: [
    { at: '.ut-card', title: 'Get an alert', body: 'Set how much a bill has to go up before you get an email. No alerts go out until you set this.' },
    { title: 'Check each bill', body: 'Bills that couldn’t be read or matched show under Needs a look. Pick the store once and it’s remembered for that account.' },
  ],
  'Loss Prevention': [
    { at: '.tab-content .view-toggle', title: 'People or orders', body: 'People looks at tickets, registers and time clocks. Product Orders looks at what stores are buying.' },
    { at: '.lp-section', title: 'Things to check', body: 'Open a section to see what stood out. These are worth a look, not proof that someone did something wrong.' },
  ],
  Setup: [
    { at: '.setup-home-grid', title: 'Everything behind the site', body: 'Pick what you want to do: upload reports, manage logins, post news, set up TV screens and more.' },
    { at: '.setup-nav', only: true, title: 'Jump between sections', body: 'Use this menu to move around Setup.' },
  ],
};

export const tutorialSteps = (tab, role) => (TUTORIALS[tab] || []).filter(s => !s.roles || s.roles.includes(role));
