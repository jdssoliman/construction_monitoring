# Software Development & Support Agreement (Draft)

This Software Development & Support Agreement (“Agreement”) is entered into as of **[Effective Date]** (the “Effective Date”) by and between:

- **Client**: **BATBI** (“Client”)
- **Service Provider**: **Jeremiah Dominic Soliman** (“Provider”)

Client and Provider may be referred to individually as a “Party” and collectively as the “Parties”.

---

## 1) Scope of Work
Provider will design, build, configure, and deploy a web-based construction cost monitoring application (the “System”) with the following agreed features:

### 1.1 Core Features
- **Multi-project mode** with project-specific planning, deliveries, daily usage, dashboard, reports, and budget.
- **Shared material catalog** managed by Admin.
- **Role-based access control** (Admin, Site Engineer, Management) and **project-level access**.
- **Project management** including project creation and **variation orders**.
- **Costing**:
  - Planned material costing (planned quantity × planned unit cost).
  - Delivered material costing (quantity × unit cost as per delivery receipt).
- **Evidence links (external URLs)**:
  - Deliveries: **Receipt URL** and **Photo URL** (e.g., Google Drive links).
  - Daily Usage: **Photo URL**.
- **Admin screens**:
  - Projects (including VO totals and contract totals).
  - Users (create user, edit access, enable/disable, delete user, set password).
- **Reports**: CSV exports.
- **UI/UX**: BATBI branding (“BATBI - Cost Monitoring”), mobile-friendly layout, consistent visible labels on input fields.

### 1.2 Deliverables
- Backend API (FastAPI) and database schema (Postgres compatible).
- Frontend web app (React/Vite).
- Deployment configuration guidance and environment variable list.
- Basic documentation for running and deploying.

### 1.3 Out of Scope (unless added via Change Request)
- Native mobile apps (iOS/Android).
- Offline mode.
- Integrations (ERP/accounting).
- Storing evidence media inside the System (the System uses external URLs).
- Formal security/compliance audits and certifications.
- Advanced SLAs unless purchased under a separate Support plan.

---

## 2) Project Timeline
- **Start Date**: **[Start Date]**
- **Target Completion Date**: **[Target Completion Date]**

Timeline depends on Client’s timely feedback, approvals, access to hosting, and provision of required information.

---

## 3) Client Responsibilities
Client will provide in a timely manner:
- Branding preferences (name, logo if required).
- Admin user list, roles, and initial project setup details.
- Hosting access (Render/Vercel/Neon accounts or credentials), or nominate an IT contact.
- Acceptance feedback and testing within the Acceptance Window.

---

## 4) Fees & Payment Terms
### 4.1 Professional Fees
Client agrees to pay Provider a fixed fee of **USD 25,000** for the Scope of Work in Section 1.

### 4.2 Payment Schedule (example)
- **40%** upon signing: **USD 10,000**
- **40%** upon staging/demo delivery: **USD 10,000**
- **20%** upon final acceptance / production deployment: **USD 5,000**

### 4.3 Support & Maintenance (optional)
Ongoing support plan (optional): **USD 1,500/month**, covering:
- Bug fixes for issues reported in production.
- Minor adjustments and operational support.
- Up to **10 hours/month** of changes; additional time billed at **USD 75/hour**.

### 4.4 Invoicing & Late Payments
Invoices are due within **14 days**. Late balances may incur **1.5%** monthly interest or the maximum allowed by law.

---

## 5) Change Requests
Any work not explicitly included in Section 1 must be agreed via written Change Request (email acceptable) including impact on cost and timeline. Provider is not obligated to begin out-of-scope work until approved.

---

## 6) Acceptance & Testing
### 6.1 Acceptance Criteria
The System is accepted when:
- Core pages load and function as described in Section 1.
- Role and project access controls work as intended.
- Reports export successfully.
- Evidence links open correctly from Deliveries and Daily Usage.

### 6.2 Acceptance Window
Client will test within **[7] business days** of delivery. If no issues are reported within this period, the release will be deemed accepted.

---

## 7) Hosting, Data, and Evidence Links
- The System stores application data in the configured database service (e.g., Neon Postgres).
- Evidence media is not stored inside the System. Users provide **external URLs** (e.g., Google Drive links).
- Client is responsible for maintaining access permissions and availability of external links.

---

## 8) Security & Access
- Provider will implement standard authentication and authorization controls.
- Client is responsible for internal password policies, credential sharing policies, and external link security.
- Provider is not responsible for breaches caused by Client’s password sharing, misconfigured sharing links, or compromised third-party accounts.

---

## 9) Intellectual Property
### 9.1 License
Upon full payment, Client receives a **perpetual, non-exclusive, internal-use license** to use the System for Client’s internal business operations.

### 9.2 Provider Know-How
Provider may reuse generalized non-confidential components, patterns, and know-how for other projects. Client confidential information is excluded.

*(Optional alternative: full assignment of IP to Client upon full payment — specify if required.)*

---

## 10) Confidentiality
Each Party agrees to keep confidential any non-public information received from the other Party and to use it only for purposes of performing this Agreement.

---

## 11) Warranty & Disclaimer
- Provider warrants the System will substantially conform to the Scope at delivery.
- For **[30] days** after acceptance, Provider will fix reproducible bugs at no additional cost (excluding new features/changes).
- Except as stated, the System is provided “as is” and Provider disclaims implied warranties to the fullest extent allowed by law.

---

## 12) Limitation of Liability
Provider’s total liability under this Agreement shall not exceed the total fees paid by Client. Neither Party is liable for indirect or consequential damages (lost profits, loss of data, etc.).

---

## 13) Termination
Either Party may terminate with **[14] days** written notice. Client will pay Provider for work completed up to termination date. Provider will deliver the current work product as-is.

---

## 14) Independent Contractor
Provider is an independent contractor and not an employee of Client.

---

## 15) Governing Law
This Agreement shall be governed by the laws of **[Jurisdiction/Country/Emirate/State]**.

---

## 16) Signatures

**Client (BATBI)**  
Name: __________________________  
Title: __________________________  
Signature: _______________________  
Date: ___________________________

**Service Provider**  
Name: **Jeremiah Dominic Soliman**  
Signature: _______________________  
Date: ___________________________

