# Arcade Operations Ticketing Modernization

## What I designed

I designed a ticketing process for a fictional arcade so staff could pick up where the last shift left off. I wrote user stories and acceptance criteria for ten requirements and planned fourteen user acceptance tests. The staff roles, operating data and targets are fictional.

[Read the case study](https://jonathancapalbo.me/arcade-ticketing-modernization.html) · [Open the requirements and test plan](https://jonathancapalbo.me/arcade-ticketing-evidence.html)

## What gets lost at shift change?

A staff member might call in a broken machine, leave a note about a refund or mention a game-card problem on the way out. The next shift has to piece together what’s urgent, who’s working on it and whether anyone checked the fix.

I proposed one form for all five types of issues, including prize disputes and facility incidents. Staff at one location would open a separate ticket for each issue. They’d handle any immediate hazard before filling out the form. The shift lead would confirm the priority and assign someone to the ticket.

## When a repair still needs work

Suppose the technician marks Machine A-12 as fixed, but the start button still doesn’t work. I wanted the shift lead to be able to send the ticket back to the same technician with a clear explanation of what failed.

Under the [closure rule](https://jonathancapalbo.me/arcade-ticketing-evidence.html#req-06), a Resolved ticket still counts as open. In [UAT-09](https://jonathancapalbo.me/arcade-ticketing-evidence.html#uat-09), the tester would try to send the ticket back without a reason. It should stay Resolved. Once the tester explains what failed and tries again, the ticket should return to In Progress with the same technician. If the technician needs to wait for a part, they can mark it Pending and record what to do next and when to check back.

## How much of a refund is left?

I proposed letting staff record a refund in parts. The ticket would stay In Progress while an authorized manager other than the requester decides. If the manager approves 10 units and staff record 6, they can still record 4. Another entry of 6 would exceed the approved amount.

If the manager declines a request, they must record why. Staff must log when and how they told the customer before resolving the ticket as declined.

I wrote two tests for the [refund criteria](https://jonathancapalbo.me/arcade-ticketing-evidence.html#ac-04). [UAT-05](https://jonathancapalbo.me/arcade-ticketing-evidence.html#uat-05) covers single and split refunds. [UAT-06](https://jonathancapalbo.me/arcade-ticketing-evidence.html#uat-06) covers rejected entries, reasons for declining a request and customer notification. Both use fictional amounts. Payment processing falls outside the project.

## What I’d confirm before a pilot

I’d ask staff to review the assignments and the operations manager to confirm who could approve refunds and up to what amount. Managers would also need to choose a time zone for daily reports. My [sample project update](https://jonathancapalbo.me/arcade-status-update.html) explains why a ticket closed at midnight makes that choice important.

I used ServiceNow’s documentation to see how the proposed process might fit the platform. Staff could report service interruptions as incidents, submit requests through the catalog and use work orders for repairs. I also looked at Workplace Service Delivery for facility issues.

My rollout plan covered how staff would switch to the new process and who would review changes. Before implementation, the team would need to check the proposal with staff and the platform owner, review licensing, security and privacy, and design any integrations. I haven’t configured a system or run the tests. All fourteen are marked **Not Executed**.

## Methods and sources

- [The Business Analysis Standard (IIBA)](https://www.iiba.org/knowledgehub/the-business-analysis-standard/)
- [Gherkin Reference (Cucumber)](https://cucumber.io/docs/gherkin/reference/)
- [Incident Management (ServiceNow)](https://www.servicenow.com/products/incident-management.html)
- [Using the Service Catalog (ServiceNow)](https://www.servicenow.com/docs/r/servicenow-platform/service-catalog/c_UsingTheServiceCatalog.html)
- [Work orders in Field Service Management (ServiceNow)](https://www.servicenow.com/docs/r/field-service-management/Work-order-fsm.html)
- [Workplace Service Delivery (ServiceNow)](https://www.servicenow.com/products/workplace-service-delivery.html)
