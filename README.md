# Jonathan Capalbo | Business Analysis & Reporting

At Comcast, I used Power Automate to filter daily sales and schedule adherence reports for my team of 10 and send the results by email or Microsoft Teams. You can [try the filters on a fictional report](https://jonathancapalbo.me/report-distribution.html#example).

I also fixed Excel formulas that skipped entire days of sales and wrote VBA macros to archive and restore monthly records. When a coworker reset the tracker by mistake, I helped [recover the sales records](https://jonathancapalbo.me/sales-activity-tracker.html#workplace-example). I rebuilt the tracker with fictional data for a [five-minute formula walkthrough](https://jonathancapalbo.me/sales-activity-tracker.html#walkthrough). Both downloadable Excel examples are macro-free.

I’m available for a permanent, full-time role in business analysis, reporting or operations. I expect to finish my master’s in Business and Information Systems at NJIT in December 2027. I’m based in Point Pleasant, New Jersey, and open to remote work in the U.S., hybrid roles and relocation.

[Portfolio](https://jonathancapalbo.me/) · [Skills and methods](https://jonathancapalbo.me/#skills) · [Résumés by role](https://jonathancapalbo.me/#resumes) · [LinkedIn](https://www.linkedin.com/in/jonathan-capalbo-2a00b9140)

## Work samples by role

- [Business analysis](https://jonathancapalbo.me/#business-analyst) · Follow a requirement from a process map to a proposed acceptance test, or see how I handled missing evidence in a gap analysis.
- [Reporting and data](https://jonathancapalbo.me/#reporting-analyst) · Reconcile a billing proposal in SQLite, check a Tableau rate or compare Python models.
- [Systems and implementation support](https://jonathancapalbo.me/#systems-operations) · Trace a failed report delivery or follow a registration error through a ServiceNow knowledge article.
- [Project coordination](https://jonathancapalbo.me/#project-coordinator) · See how my NJIT teams reconciled two counts of busy hours and delivered a four-part presentation.

## Explore the projects

### Daily reports in Teams and email

I checked the date, filters and figures in the Power Automate output against the source Tableau report. When deliveries stopped, I compared two emails and found that the report’s subject line had changed. I updated the flow and [verified the fix with test emails](https://jonathancapalbo.me/report-distribution.html#contribution).

### Visit Close

I used Python and SQLite with AI assistance to reconcile 120 fictional visit IDs against sponsor confirmations, contract rates and prior charges. A test query counted a $450 fee twice. Grouping the charges by visit before joining them to the fee brought the balance from $700 to $250.

[Follow the billing review](https://jonathancapalbo.me/visit-close.html) · [Run the SQLite example](downloads/Visit_Close.sql) · [Review all 15 checks](downloads/Visit_Close_Checks.csv)

### Role Qualification Analysis

I built an offline tool in Python and SQLite with AI assistance. I compared 20 fictional applicants with 165 U.S. postings, then repeated the 3,300 comparisons with 81 simulated answers. Shortlist entries rose from 23 to 35. Seven applicants gained entries. Ten answers supplied missing evidence for minimum requirements. Two clarified duties for applicants who already met the minimums.

Only one applicant went from an empty shortlist to having an option. I prepared the replies with the requirements in view. The results show how the rules handled new evidence. I didn’t measure screening accuracy or hiring outcomes.

[Try the analyst trainee demo](https://jonathancapalbo.me/qualification-analysis.html#demo) or [replay the nine recorded decisions in Python](https://github.com/jon314159/role-qualification-analysis).

In a [separate test of job title filters](https://jonathancapalbo.me/qualification-analysis.html#title-test), I used the same 20 profiles to select 31 other postings and review related titles. Including those titles raised the number of people with a shortlisted job from 4 to 17. All 4,480 findings about required and preferred qualifications stayed the same.

### Tracking My Job Search with Python

I adapted [Mads Lorentzen’s AI Job Search](https://github.com/MadsLorentzen/ai-job-search) to track listings and applications. In an offline comparison of 83 saved results, the revised code recovered 11 job descriptions and flagged three others for review. The usable count rose from 19 to 27.

[Read the search audit](https://jonathancapalbo.me/job-search-operations.html#contribution)

### Chicago Food Inspections

I helped build four Tableau dashboards with Camerun Hannah, Mostafa Moawad and Yovanny Moscoso Huaman using 123,673 Chicago inspection records from 2019 through 2025. I chose metrics and charts, checked filtered rates by hand and presented the citywide trend. I also [combined our four recordings](https://jonathancapalbo.me/chicago-food-inspections.html#team-presentation), checked the audio and transitions and submitted the presentation on time.

[Read the case study](https://jonathancapalbo.me/chicago-food-inspections.html) · [Download the four-dashboard Tableau workbook](downloads/Chicago_Food_Inspections.twbx) · [Validation totals](downloads/Chicago_Food_Inspections_Validation.json) · [Four dashboards on Tableau Public](https://public.tableau.com/app/profile/jonathan.capalbo/viz/Chicago_Food_Inspections_17926114522930/3Geography)

The downloadable workbook contains the source CSV and omits author and machine metadata. The case study shows previews from Tableau Desktop 2026.2 and charts based on the workbook’s data.

Among [routine visits to high-risk restaurants](https://jonathancapalbo.me/chicago-food-inspections.html#routine-restaurants), the failure rate fell from 28.1% in 2023 to 23.5% in 2025. The two years include different restaurants and repeat visits.

### Bike-Sharing Demand Analysis

For my NJIT team’s Capital Bikeshare project, I used pandas to check 17,379 hourly records and scikit-learn to train a Random Forest in Python. A teammate and I initially counted different numbers of busy hours. We [checked the time split and cutoff](https://jonathancapalbo.me/bike-sharing.html#models) and agreed on 2,174 busy hours in the test period.

The model used calendar data and observed weather to classify the last 3,476 hours with 91.4% accuracy. It missed 204 busy hours and raised 95 false alarms. The [cost calculator](https://jonathancapalbo.me/bike-sharing.html#costs) lets you compare both errors across our team’s four models.

[Compare results by hour](https://jonathancapalbo.me/bike-sharing.html#hourly) · [Model and test results](https://github.com/jon314159/bike-sharing-demand) · [Python script](downloads/bike_sharing_random_forest.py) · [Package versions](downloads/bike_requirements.txt) · [UCI Bike Sharing dataset](https://doi.org/10.24432/C5W894)

### Activity Reporting: Excel and Tableau

The full Excel tracker links 31 daily logs to a dashboard. In the fictional July data, sales reached 324 units against a monthly goal of 310. Sales still fell short of the separate 11-unit daily target on 17 days.

I [compared the two groups of days](https://jonathancapalbo.me/sales-activity-tracker.html#daily-comparison). Days below target averaged fewer interactions, but a similar percentage ended in a sale. The [workbook notes](case-studies/sales-activity-tracker.md) explain how to change months, rename products and correct flagged entries.

I used AI to help build a Tableau dashboard and a React version for the browser. Both let you change the daily target and see which of the 465 fictional records make up each count.

[Walk through the five-minute formula fix](https://jonathancapalbo.me/sales-activity-tracker.html#walkthrough) · [Download the formula demo](downloads/July_Formula_Demo.xlsx) · [Download the full Excel tracker](downloads/Fictional_Sales_Activity_Tracker.xlsx)

[Tableau workbook](downloads/Activity_Outcomes_Daily_Target_Review.twbx) · [Native Tableau export](assets/images/tableau-activity-review.png) · [Fictional source CSV](downloads/Fictional_Activities.csv) · [Browser explorer](https://jonathancapalbo.me/sales-activity-tracker.html#browser-explorer)

The browser view uses React and ReactDOM 18.3.1, served from `assets/vendor/react-18.3.1` with their MIT license. Serve the site over HTTP to load the JSON dataset. There’s no build step. Visitors can still read the totals, view the Tableau export and download the files if JavaScript or the dataset fails to load.

### ServiceNow Registrar Portal

At Comcast, I used ServiceNow to report software issues, document how to reproduce them and track fixes. I repeated the original steps to check whether the problem was resolved.

In a separate NJIT lab, I configured a searchable ServiceNow portal prototype and organized 42 articles into 12 categories. I [rewrote the registration guide](https://jonathancapalbo.me/servicenow-njit-registrar.html#article-revision) to explain common Banner errors, including who to contact about a hold.

[Read the case study](https://jonathancapalbo.me/servicenow-njit-registrar.html)

### Arcade Operations Ticketing Modernization

I mapped how staff at a fictional arcade would report a problem, assign an owner and verify a fix. I wrote 10 requirements and designed 14 acceptance tests for the proposed workflow.

The proposed refund policy allows staff to split an approved amount across entries. The [test plan](https://jonathancapalbo.me/arcade-ticketing-evidence.html#uat-05) covers the running balance, declines and customer notification. The [one-page project update](https://jonathancapalbo.me/arcade-status-update.html) also has a [printable PDF](downloads/Arcade_Project_Status_Update.pdf).

[Read the case study](https://jonathancapalbo.me/arcade-ticketing-modernization.html) · [View the supporting work](https://jonathancapalbo.me/arcade-ticketing-evidence.html)

### Movie Rental Database

My NJIT team built an Oracle database that tracks each copy of a movie separately. Our read-only SQL view lists the copies still on loan.

The public copy uses fictional customer details. It passed 43 checks but still allowed two open rentals for the same copy and returns dated before checkout. I used AI to help write a separate script that blocks both cases. The recorded results show all 20 revision tests passed on Oracle AI Database 26ai Free (23.26.3.0.0). The checks covered one session at a time and did not measure performance.

[Read the SQL case study](https://jonathancapalbo.me/sql-movie-rental.html) · [Oracle scripts and test results](https://github.com/jon314159/oracle-movie-rentals) · [Download the original SQL project](https://jonathancapalbo.me/downloads/Movie_Rental_Database.sql)

[Download the separate Oracle revision](https://jonathancapalbo.me/downloads/Movie_Rental_Improvements.sql) · [Download revision tests](https://jonathancapalbo.me/downloads/Movie_Rental_Improvements_Validation.sql)

[Recorded revision results](https://jonathancapalbo.me/downloads/Movie_Rental_Improvements_Validation_Results.json) · [Recorded test output](https://jonathancapalbo.me/downloads/Movie_Rental_Improvements_Validation_Output.txt)

A separate [read-only overlap audit](downloads/Movie_Rental_Overlap_Audit.sql) finds rentals that share time on the same copy. A return and checkout at the same instant are allowed. Six SQLite tests cover the query. The recorded Oracle results above cover the earlier revision only.

## Résumés

[Download résumé (PDF)](https://jonathancapalbo.me/resume.pdf)

### Role-specific versions

- [Business analysis, systems and implementation support](https://jonathancapalbo.me/downloads/Jonathan_Capalbo_Business_Analyst_Resume.pdf)
- [Reporting & operations](https://jonathancapalbo.me/downloads/Jonathan_Capalbo_Reporting_Operations_Resume.pdf)
- [Data analyst](https://jonathancapalbo.me/downloads/Jonathan_Capalbo_Data_Analyst_Resume.pdf)
- [Project coordination](https://jonathancapalbo.me/downloads/Jonathan_Capalbo_Project_Coordination_Resume.pdf)

## Run the checks

From the repository root, use Node.js 24 and a Python 3.12 environment with pip. The workflow runs on pull requests and pushes to `main`.

```sh
python -m pip install -r tests/requirements.txt
npm install --ignore-scripts
npx playwright install chromium
npm test
```

The browser tests serve local files and block outbound requests, including analytics. They check links, sharing previews, keyboard navigation, large text, saved filters, pagination, error recovery and report routing. On the homepage, project links carry a role only while its panel is open. Project pages keep the incoming role for subsequent clicks.

Python checks the activity CSV against the browser data and recomputes the comparisons from both datasets. The résumé tests build temporary PDFs. A separate check compares the stakeholder PDF’s text and links with the printable portion of `arcade-status-update.html`. The SQL tests use an in-memory database. Native Excel, Tableau and Oracle checks are separate.

The workflow also builds the site with GitHub Pages and runs `python tests/check_pages.py` against `_site`. This checks the three supporting articles, their navigation, search indexing instructions and local downloads.

## Refresh the link previews

Edit `tools/preview-sheets.html` and run `node tools/render_previews.cjs` with Playwright installed. Check each PNG in `assets/previews` against its project page and update the corresponding image description. The homepage, Excel and ServiceNow pages use the original portrait, dashboard and portal images.
