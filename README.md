# FoodLens — AI-Powered Food Intelligence Platform

> *"We don't just show you the label—we explain it, personalize it, and remember it."*

**FoodLens** is a full-stack, AI-powered food intelligence and decision-support web application designed to help consumers understand packaged food products and make healthier, goal-aligned grocery choices.

Instead of leaving shoppers with dense nutrition tables and cryptic additive codes, FoodLens converts food-label data into **understandable, personalized, explainable, and actionable** insights.

> **Disclaimer:** FoodLens is an educational and decision-support platform. It does not provide medical diagnosis, treatment, or cure recommendations—always verify allergen labels directly on product packaging.

---

## Project Brief & Key Features

- **Multi-Mode Product Scanning**: Identify products via live camera barcode scanning (`html5-qrcode`), manual barcode lookup via the Open Food Facts API (`v3`), or OCR-based packaging/label scanning (`RapidOCR` + `OpenCV`, with optional `Tesseract` fallback).
- **Dual Scoring Engine**: Computes both a transparent **General Nutrition Score** and a **Personalized Suitability Score** tailored to user dietary profiles (e.g., diabetes-friendly, low-sodium, high-protein, weight management, vegetarian/vegan, and allergen alerts).
- **Ingredient & Additive Explainer**: Decodes complex ingredients and INS/additive numbers into clear, plain-language explanations and warnings.
- **AI-Assisted Explanations & Alternatives**: Generates concise score breakdowns and healthier alternative suggestions (uses OpenAI when `OPENAI_API_KEY` is configured, with a built-in offline explanation generator fallback).
- **Product Comparison & Basket Analysis**: Compare products side-by-side and evaluate the nutritional balance of a full shopping basket.
- **Smart Indian Basket & Shopping Lists**: Includes a seeded Indian food catalogue (`IFCT 2017 / ICMR-NIN`-referenced benchmarks) for budget- and nutrition-aware Smart Basket planning and persistent shopping lists (`My Lists`).
- **Nutrition Dashboard & Scan History**: Tracks scan history and nutritional trends for registered users using JWT-authenticated accounts.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Axios, `html5-qrcode`, Recharts, Lucide React |
| **Backend** | Python, FastAPI, Uvicorn, SQLAlchemy, Pydantic (`pydantic-settings`), PyJWT, Passlib (`bcrypt`), HTTPX |
| **OCR & Vision** | `rapidocr-onnxruntime`, `opencv-python-headless`, `pillow`, `pytesseract` (optional) |
| **Database** | SQLite (`foodlens.db` by default; configurable via `DATABASE_URL`) |
| **Testing & Lint** | `pytest`, `pytest-asyncio` (backend) · `oxlint`, `tsc` (frontend) |

---

## Project Structure

```text
ITUP301_24IT098_24IT105_FoodLens/
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI routers (auth, profile, scan, products, compare, basket, smart_basket, history, dashboard)
│   │   ├── core/           # Configuration (config.py) and JWT security helpers (security.py)
│   │   ├── database/       # SQLAlchemy models and DB connection
│   │   ├── schemas/        # Pydantic request/response schemas
│   │   ├── services/       # Scoring engine, OCR, barcode lookup, AI explanations, ingredient & smart basket services
│   │   └── main.py         # FastAPI app entrypoint & DB seeding on startup
│   ├── tests/              # Pytest test suite
│   └── requirements.txt    # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── components/     # Reusable UI components (Navbar, scanner modal, score ring/badges, etc.)
│   │   ├── context/        # Auth & Theme contexts
│   │   ├── pages/          # Landing, Dashboard, Scan, Product Details, Compare, Basket, Smart Basket, My Lists, History, Profile
│   │   ├── services/       # Axios API client (/api proxy)
│   │   └── App.tsx         # Main application routing & layout
│   ├── package.json        # Node dependencies and scripts
│   └── vite.config.ts      # Vite config with /api proxy to backend port 8000
├── FoodLens_SRS.md         # Software Requirements Specification
├── FoodLens_IEEE_Paper.tex # Project IEEE research paper source
└── FoodLens_File_Architecture_Dictionary.pdf
```

---

## Getting Started

### Prerequisites

Make sure you have the following installed before setting up the project:

- **Git**
- **Python 3.10+** (with `pip` and `venv`)
- **Node.js 18+ / 20+** and **npm**
- *(Optional)* **Tesseract OCR** binary (only needed if you want Tesseract alongside RapidOCR; RapidOCR works out of the box)
- *(Optional)* **OpenAI API Key** (if omitted, FoodLens automatically uses its built-in offline explanation generator)

---

### 1. Clone the Repository

```bash
git clone https://github.com/DeepTandel045/ITUP301_24IT098_24IT105_FoodLens.git
cd ITUP301_24IT098_24IT105_FoodLens
```

---

### 2. Backend Setup & Run (`backend/`)

Open a terminal in the project root and move into `backend`:

```bash
cd backend
```

#### Create and Activate a Virtual Environment

**Windows (PowerShell):**
```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

**Windows (Command Prompt):**
```cmd
python -m venv venv
venv\Scripts\activate.bat
```

**macOS / Linux:**
```bash
python3 -m venv venv
source venv/bin/activate
```

#### Install Python Dependencies

```bash
pip install -r requirements.txt
```

#### Optional Environment Variables (`backend/.env`)

The backend works out of the box with zero configuration (using SQLite `./foodlens.db` and offline AI fallback). If you want to customize settings, create a `.env` file inside `backend/`:

```env
DATABASE_URL=sqlite:///./foodlens.db
SECRET_KEY=change-this-secret-key-in-production
OPENAI_API_KEY=your-openai-api-key-if-available
TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe
```

#### Start the Backend Server

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

On startup, FastAPI automatically creates database tables (if missing) and seeds the ingredient knowledge base and Indian food catalogue.

- **Backend API Base:** `http://127.0.0.1:8000`
- **Interactive Swagger Docs:** `http://127.0.0.1:8000/docs`
- **Health Check:** `http://127.0.0.1:8000/api/health`

---

### 3. Frontend Setup & Run (`frontend/`)

Open a **second terminal** from the project root and move into `frontend`:

```bash
cd frontend
```

#### Install Node Dependencies

```bash
npm install
```

#### Start the Development Server

```bash
npm run dev
```

- **Frontend App URL:** `http://localhost:5173`
- Vite automatically proxies all `/api` requests to `http://127.0.0.1:8000` (configured in `frontend/vite.config.ts`), so ensure the backend server is running at the same time.

---

## Working With the Project (Common Commands)

### Running Backend Tests

From `backend/` (with your virtual environment activated):

```bash
pytest
```

### Building & Linting the Frontend

From `frontend/`:

```bash
# Type-check and build production bundle into frontend/dist/
npm run build

# Run oxlint
npm run lint

# Preview the production build locally
npm run preview
```

---

## Contributors

- **Deep Tandel** (`24IT098`)
- **Maulik Vaghela** (`24IT105`)
