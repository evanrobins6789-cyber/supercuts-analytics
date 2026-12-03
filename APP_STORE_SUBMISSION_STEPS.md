# Instructions for Claude in Chrome: submit "Supercuts Dashboard" to App Store review (unlisted)

> **Used 2026-12-03**: 1.0 (Build 6) submitted 3:14 PM ET, unlisted request sent 3:17 PM ET. Corrections from that run are folded in below. For a later version, skip Parts 1, 4 and 6 unless something changed.

You are helping the owner submit their iPhone app for App Store review and request **unlisted** distribution. Work in the owner's Chrome, where they are already signed in to App Store Connect and to the dashboard site.

**Ground rules**
- Do not click **Submit for Review** (Part 5) or **Release This Version** (Part 7) until the owner says "go" in chat. Summarize what you filled in first.
- STOP and ask the owner when a step says **ASK**, when a field asks for something not given here, or when the page looks different from what's described.
- Do not change anything in **Certificates, IDs & Profiles**, **Users and Access**, **Agreements**, **Banking** or **TestFlight**.
- Click **Save** (top right) after each section on a page before leaving it.

**Facts you'll need**
- App name: **Supercuts Dashboard**. App Apple ID: **6838362098**. Version **1.0**, the newest **iPhone-only** build in TestFlight → iOS Builds (1.0 went in with **Build 6**; Builds 3 and 4 declared iPad, don't use them).
- Website / Support URL: `https://supercuts-analytics-llxh.vercel.app`
- Privacy Policy URL: `https://supercuts-analytics-llxh.vercel.app/privacy.html`
- Login: the app's Sign In screen asks for a **PIN only** (no username). New people use "Create a Login" with a phone number already on the roster.
- Every logged-in page has **Privacy Policy · Delete my login** at the bottom (account deletion for guideline 5.1.1(v)).

---

## Part 1: Create the Apple reviewer test login (owner + Supabase)

The roster upload in Setup replaces the whole roster, so **do NOT use a roster upload to add one person**. Use SQL instead:

1. The reviewer gets one store, **Avondale (80793)**, already chosen by the owner. They'll see that store's numbers as a Manager.
2. Go to `https://supabase.com/dashboard`. Open the project whose ID starts with **`irxqyd`** (NOT the "store-analytics" project or any other). Open **SQL Editor** → **New query**.
3. Paste and run exactly:
   ```sql
   insert into employees (employee_code, name, phone, role, store_codes, active)
   values ('APPLE-REVIEW', 'Apple Reviewer', null, 'manager', '{80793}', true);
   ```
   It should say "Success. 1 row" (or similar). If it errors, copy the error to the owner and stop.
4. Go to `https://supercuts-analytics-llxh.vercel.app` (owner is logged in) → **Setup** (its password lock comes back on every page reload, so do all of this in the same page load as the unlock) → **Employee Access**. Find **Apple Reviewer** → **Set PIN**. **ASK** the owner for a PIN, or pick one: at least 5 letters/numbers, e.g. `Review2026`. Note it down. **Set PIN opens a native browser `prompt()`** that automation can't type into, so have the owner type the PIN.
5. In a **private/incognito window**, open the site, tap **Sign In**, enter that PIN, and confirm it logs in and shows the store. Close the incognito window. **Don't tap "Delete my login"** on this account.

## Part 2: Screenshots (the owner does this part)

Apple needs at least 1 (best 3 to 5) iPhone screenshots. App Store Connect now asks for **"iPhone with Dynamic Island (medium display)"**: **1206 × 2622** straight from an iPhone 16 Pro / 17 is accepted as-is (no resizing). There is no "6.9" Display" box any more.
1. Tell the owner: "On your iPhone, open the app, turn on **Presenter Mode** (Setup → Presenter Mode) so no real names show, then screenshot the Home, Overview, My Numbers and News tabs (side button + volume up). AirDrop/email them to this computer."2. Wait for the owner to say the files are on the computer. You may not be able to choose local files yourself; if not, ask the owner to drag them in when you reach Part 3 step 2.

## Part 3: Version page

1. Go to `https://appstoreconnect.apple.com` → **Apps** → **Supercuts Dashboard** → **Distribution** tab → under "iOS App" on the left, click **1.0 Prepare for Submission**.
2. **Previews and Screenshots**: upload the screenshots to the **Asset Library** first. In the Product Page section, the dropdown opens on "Header and Search Results". Switch it to **App Previews and Screenshots**, then click **Browse Assets** and pick them. Leave iPad empty. If it insists on iPad screenshots, the attached build declares iPad support: attach an iPhone-only build instead (or **ASK**).
3. **Promotional Text**: leave blank.
4. **Description**, paste:
   > Supercuts Dashboard is the internal app for team members of our franchise salons. See your own sales, services, goals and pay progress, read company news, and get updates from your manager. Managers and district leaders can follow their stores' numbers.
   >
   > This app is for employees only. You need a login from your salon to use it.
5. **Keywords**: `salon,stylist,dashboard,team,sales,goals`
6. **Support URL**: `https://supercuts-analytics-llxh.vercel.app`
7. **Marketing URL**: leave blank.
8. **Version**: `1.0`. **Copyright**: **ASK** the owner for the legal company name, then enter `2026 <company name>`.
9. **Build**: click **Add Build** (or the **+** next to Build) → select the newest iPhone-only build (if an older build is attached, remove it first) → **Done**. If an "Export Compliance" / encryption question appears, answer **No** (the app doesn't use non-exempt encryption).
10. **Game Center**: leave off.
11. **App Review Information**:
    - Check **Sign-in required**.
    - **User name**: `PIN only - no username` (if the field rejects that, use `reviewer`).
    - **Password**: the reviewer PIN from Part 1.
    - **Contact Information**: **ASK** the owner for first name, last name, phone and email.
    - **Notes**, paste:
      > This is an internal app for employees of our franchise salons; it will be distributed as an unlisted app. There is no public sign-up: accounts are created by the owner from the employee roster, and employees sign in with a PIN only. To sign in, tap "Sign In" and enter the PIN given in the Password field (there is no username). The demo account is a store Manager. Account deletion: scroll to the bottom of any page after signing in and tap "Delete my login". Please note it permanently disables the demo account, so if you test it, the next sign-in will fail.
12. **App Store Version Release**: choose **Manually release this version**.
13. Click **Save** (top right). Fix anything shown in red.

## Part 4: Left-menu sections

**A. App Information** (left menu, under General)
- **Subtitle**: `Team dashboard for our salons` (optional).
- **Category**: Primary **Business**. Secondary: leave blank.
- **Content Rights**: "No, it does not contain, show, or access third-party content."
- **Age Rating**: click **Set Up Age Ratings** / **Edit**. Answer **None** / **No** to every question, including "Unrestricted Web Access" = **No** (the app only opens the company's own site). Result should be **4+**. **Done**.
- Click **Save**. (The Privacy Policy URL is no longer set here. It's on the App Privacy page.)

**B. App Privacy** (left menu)
- **Privacy Policy URL**: `https://supercuts-analytics-llxh.vercel.app/privacy.html` (set on this page).
- Click **Get Started** (or **Edit**) for data collection. Answer **Yes, we collect data from this app**.
- Select these data types, then **Save**:
  - Contact Info → **Name**, **Phone Number**
  - Financial Info → **Other Financial Info**
  - Identifiers → **Device ID**
  - Usage Data → **Other Usage Data**
- For **each** type, answer:
  - Used for: **App Functionality** only.
  - Linked to the user's identity: **Yes**.
  - Used for tracking: **No**.
- Click **Publish** (top right) on the App Privacy page.

**C. Pricing and Availability** (left menu)
- **Price**: **Free** (USD 0.00).
- **Availability**: **ASK** the owner; recommended: **United States only**. At minimum, uncheck **China mainland**. **Save**.

**D. App Compliance** (left menu)
- The China Security Assessment and AIGC rows still show "Missing Info" even with China mainland removed. They didn't block submission. If something else is required, **ASK** the owner and show them the text.

## Part 5: Submit for review (owner says "go" first)

1. Go back to **1.0 Prepare for Submission**.
2. Click **Add for Review**. If it lists missing items, fix them and click it again.
3. Show the owner a summary and wait for "go". Then click **Submit for Review** (or **Submit to App Review**).
4. Status should change to **Waiting for Review**. Tell the owner. Review usually takes 1 to 3 days; Apple emails status changes.

## Part 6: Request unlisted distribution (right after submitting)

1. The form is at `https://developer.apple.com/contact/request/unlisted-app/`. **If Apple approves, unlisted is permanent**: the app can't go back to public or to Apple Business distribution.
2. Fill in:
   - App name: **Supercuts Dashboard**; App Apple ID: **6838362098**.
   - Description / why unlisted:
     > Internal app for the employees of our franchise salons (stylists, managers and district leaders). It is not meant for the general public: there is no public sign-up, and only people on our employee roster can create a login. We will share the App Store link directly with our staff.
   - It also asks for: organization type (Business), distributed internally only, number of users and of unmanaged devices (**digits only**; 1000 was used), number of organizations (1), audience (full- and part-time employees), category (Employee communication), region (USA), and a required **terms checkbox** that the owner ticks.
   - Contact details: **ASK** the owner if not pre-filled.
3. Submit. Apple reviews this separately. **The app must not be released before Apple confirms unlisted is approved** (otherwise it goes public and searchable).

## Part 7: Release (later, owner says "go" first)

1. When the version status is **Pending Developer Release** AND Apple has confirmed unlisted distribution, open **1.0** and click **Release This Version**.
2. After a few hours, open `https://apps.apple.com/us/app/id6838362098` and confirm it shows the app with a **Get** button. That's the link to give staff.

## If Apple rejects it
Copy Apple's full message from **App Review** (Resolution Center) and give it to the owner to pass to Claude Code. Don't change the app or reply to Apple yourself.
