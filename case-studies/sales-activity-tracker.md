# Activity Reporting: Excel and Tableau

## Why I built the demo

At Comcast, some sales I’d already logged in Excel were missing from the monthly total. I corrected formulas that skipped entire days and verified the result against my own sum of the daily sales.

I also wrote VBA macros to archive, reset and restore the tracker. When a coworker advanced the month by mistake, I helped them recover the records. The downloadable workbooks below focus on formulas and contain no macros.

I rebuilt the tracker with fictional data. I also made a smaller workbook so you can try the fix without working through all 31 daily tabs.

[Walk through the five-minute formula demo](https://jonathancapalbo.me/sales-activity-tracker.html#walkthrough) · [Download the formula demo (Excel)](../downloads/July_Formula_Demo.xlsx) · [Download the full tracker (Excel)](../downloads/Fictional_Sales_Activity_Tracker.xlsx)

In the demo, the formula in **Month close B8** stops at July 29. It misses 12 units on July 30 and 8 on July 31. Extending the range to the bottom of the table would also count five units sold in August.

Copy B9 into B8. The `SUMIFS` formula counts sales on or after July 1 and before August 1. July’s total goes from 304 to 324 units, which puts it 14 units above the goal of 310. Cell E8 changes from **Review** to **Match** because sales by date now agree with sales by product.

## Comparing the same records in Tableau and React

I used AI to help build a Tableau workbook and a React browser version of the demo. I tested their filters and checked both against the 465 fictional records in Excel.

- [Packaged Tableau workbook](../downloads/Activity_Outcomes_Daily_Target_Review.twbx), with its fictional CSV included
- [Native Tableau export](../assets/images/tableau-activity-review.png)
- [All 465 fictional source records](../downloads/Fictional_Activities.csv)
- [React browser explorer](https://jonathancapalbo.me/sales-activity-tracker.html#browser-explorer)

In both versions, the monthly totals and daily charts cover all of July. The charts show units sold, interactions, completion rate and units per completed interaction. I calculated the completion rate by dividing the number of interactions that ended in a sale by the total number of interactions.

Select a product or outcome to narrow the counts and the list of records. Choosing a day or a count narrows just the list. For example, select the 73 completed Core interactions to see those records. A **Yes** in the Follow-up column means someone requested a follow-up during that interaction. The log doesn’t say what happened later.

### In the browser

You can use the keyboard to select a count and open **Details** for all 10 fields. If you switch from Core to Plus, the browser clears the Core count and keeps any day you selected. **Clear chart selection** keeps the product and outcome filters. **Reset all controls** brings back all 465 records and the 11-unit daily target.

To share a result, open the records link below the counts and copy the page address. It preserves the target, filters, selected day and count, and current page of records.

### In Tableau

Open the packaged workbook to use its filters. The PNG is a preview. Press **Escape** to clear a chart selection. To start over, choose **All products** and **All outcomes**, then set the daily target to 11.

## How I set up the full Excel tracker

The [full workbook](../downloads/Fictional_Sales_Activity_Tracker.xlsx) has 35 sheets. I kept each day’s entries beside its totals so I could check a single date without filtering the whole month. The trade-off is maintenance. When I change a daily formula, I have to update every sheet that uses it and check the monthly totals again.

Start on the **Dashboard** to compare daily sales and monthly product totals with their goals. To check a figure, open **Monthly Summary** and find that day’s row. Each row links to a tab from **Day 01** through **Day 31**. Each daily tab holds up to 20 entries in a filterable table, with totals by product alongside it.

The blue cells on **Settings** hold the month, product names, goals and points per unit. **Read Me** explains how to change the sample and lists the information I left out.

### Changing the month and goals

Enter the first day of the month in **Settings B6**. B7 calculates the number of days. All 31 tabs stay in the file, but the summary, dashboard and charts exclude dates outside that month. The entries stay on their tabs, so save a separate copy before entering another month’s records.

Give each product a unique name. When you rename a product, the sample rows and dropdown choices update automatically. If you selected, typed or pasted the old name yourself, select the new name again on those rows.

Use whole numbers for unit, activity and day goals. The target number of days must fit the month. Point values and point goals can include decimals. All goals and point values must be zero or higher.

If you leave a goal blank, the dashboard warns you and the affected results show **n.a.** Check the highlighted cells on Settings. Enter 0 if that’s the goal you want. For example, clearing the daily target leaves the count of qualifying days unavailable. Setting it to 0 means all 31 days in July qualify.

### Entering a sale

Use the dropdowns for product, outcome and follow-up. Enter 1 to 10 whole units for **Completed** and 0 for other outcomes. Choose **Yes** for **Follow-up** and **No** otherwise. Column I identifies the field to correct. A flagged row with an ID counts as an activity but earns no units or points. Paste values only into the input fields so the Points and Check formulas stay intact.

## How July beat the monthly goal with 17 days below target

All four products beat their goals. Together they accounted for 324 units, **104.5%** of the 310-unit monthly goal. The sample also earned 402.5 points against a goal of 400, or **100.6%**.

I set the daily target separately. At 11 units a day for 31 days, that adds up to 341 units. The same 324 units represent **95.0%** of that pace.

I grouped the days by whether sales reached 11 units. The days below target had fewer interactions on average, with similar completion rates.

- The 17 days below target averaged 14.2 interactions a day. Of 242 interactions, 148 ended in a sale (61.2%), for a total of 154 units.
- The 14 days at or above target averaged 15.9 interactions a day. Of 223 interactions, 134 ended in a sale (60.1%), for a total of 170 units.

I’d ask how the team set the two goals and check staffing and demand before drawing conclusions about why those days fell short.

## How I checked the results

### Excel

The September 11, 2026 check compared sales by date and by product with the saved totals. Both calculations gave the same 324 units and 402.5 points across 465 activities. All 95 Follow-up entries had a Yes flag. I also spot-checked the notes. The corrections to those notes in September left the figures and formulas unchanged.

The December 2026 Excel tests covered changes to the records and settings.

- With the same daily entries, the tracker counted 295 units for February 2026, 304 for February 2024, 316 for April 2026 and 324 for July 2026. Both lines on the daily chart ended on the last day of each month.
- Changing D10 on Day 01 from **Completed** to **No sale** while leaving one unit in the row triggered a warning. July still had 465 activities, with 323 completed units and 401 points.
- Clearing the daily target, a product goal or a point value left the affected results unavailable. The tracker kept the figures that didn’t depend on the missing value.

### Tableau

The October 6, 2026 checks covered all 10 fields in each of the 465 records, the source worksheet, the Tableau preview and the download. In Tableau, changing the daily target left the monthly totals intact. After a day selection narrowed the results to zero, pressing Escape brought back all 22 records that matched the filters.

The Tableau workbook has a fixed layout and a scrollable list of records. I haven’t verified every Tableau control on phones, with a screen reader, by keyboard alone or at 200% text size.

### Browser

Browser tests covered daily targets of 0, 10, 11, 12, 13 and 25 units, every day and outcome count, and all 465 records across 47 pages. I also checked keyboard and touch controls, selections with no matches, failed loads and the page with JavaScript off.

At widths of 320, 390, 768 and 1440 pixels, the expanded daily and record tables fit without horizontal scrolling at both normal and 200% text size.

## Running the browser version locally

Serve the site over HTTP so the explorer can load its JSON data. It uses `createRoot` and `createElement` with local copies of React and ReactDOM 18.3.1 and their MIT license. There’s no build step. The Excel walkthrough uses plain JavaScript. The results table and downloads also work with JavaScript off.

## What I left out of the public files

All product names, goals, sales records and chart values in this example are fictional. I left out customer, account and employee identifiers, employer pricing and offers, compensation details, actual performance figures and internal procedures.
