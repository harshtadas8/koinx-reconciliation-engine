# KoinX Transaction Reconciliation Engine

A robust backend REST API designed to ingest, sanitize, and reconcile cryptocurrency transactions between user diaries and official exchange exports. 

🌍 **Live API Base URL:** `https://koinx-reconciliation-engine.onrender.com/`
📦 **GitHub Repository:** `https://github.com/harshtadas8/koinx-reconciliation-engine`

*(Note: The API is hosted on a free Render instance. It may take 30-50 seconds to "wake up" upon the first request).*

## 🏗️ Architecture & Tech Stack
- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** MongoDB Atlas
- **File Processing:** `csv-parser` & `multer`

## 🚀 Setup & Installation

**1. Clone the repository and install dependencies:**
\`\`\`bash
git clone https://github.com/harshtadas8/koinx-reconciliation-engine.git
cd koinx-reconciliation-engine
npm install
\`\`\`


**2. Environment Variables:**
Create a `.env` file in the root directory.
\`\`\`env
PORT=3000
MONGO_URI=your_mongodb_connection_string
TIMESTAMP_TOLERANCE_SECONDS=300
QUANTITY_TOLERANCE_PCT=0.01
\`\`\`

**3. Run the Server:**
\`\`\`bash
# Development mode
npm run dev

# Production mode
npm start
\`\`\`

## 🧠 Key Decisions & Edge Cases Handled

Per the assignment requirements, the following architectural decisions were made to handle unclear requirements and ensure production readiness:

1. **Memory-Safe File Ingestion:** Instead of loading the entire CSV into memory using `fs.readFileSync`, the application uses `fs.createReadStream().pipe(csv())`. This ensures the server will not crash due to memory overflow if given a file with 100,000+ rows.
2. **Preventing Double-Matching:** A specific edge case arises if the user logs duplicate transactions. The matching engine implements a `Set` (`matchedExchangeIds`) to track which Exchange ObjectIds have already been successfully paired, ensuring one exchange transaction is never consumed by two user transactions.
3. **Handling File Uploads:** While testing can be done with local static files, a true API should accept external payloads. I integrated `multer` to handle `multipart/form-data` uploads on the `/reconcile` route, followed by an immediate cleanup function (`fs.unlinkSync`) to delete temporary files from the server post-ingestion.
4. **Database-Layer Aggregation:** The `/report/:runId/summary` endpoint utilizes MongoDB's `$group` aggregation pipeline. Counting the categories at the database layer is highly efficient (O(1) transfer to the Node server) compared to fetching all documents and filtering them in JavaScript.

## 📡 API Reference

### 1. Trigger Reconciliation
Uploads the CSV files and executes the matching engine.
- **URL:** `/reconcile`
- **Method:** `POST`
- **Body Type:** `multipart/form-data`
  - `user_file`: The user CSV file.
  - `exchange_file`: The exchange CSV file.

### 2. Get Full Report
Returns all processed transactions with fully populated MongoDB documents.
- **URL:** `/reconcile/report/:runId`
- **Method:** `GET`

### 3. Get Summary Counts
Returns a JSON aggregation of the categorization buckets.
- **URL:** `/reconcile/report/:runId/summary`
- **Method:** `GET`

### 4. Get Unmatched Items
Returns only the problem rows to highlight discrepancies.
- **URL:** `/reconcile/report/:runId/unmatched`
- **Method:** `GET`

## 🐳 Docker Support (Optional)
To run the application in an isolated containerized environment:
\`\`\`bash
docker-compose up --build
\`\`\`