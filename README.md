# Cloud Storage System

A full-stack file and media storage application built with **React.js**, **Node.js**, **MongoDB**, and **Cloudinary** for uploading, managing, and serving media assets with persistent database metadata.

## Features

* **File & Media Upload:** Upload files from the React client to the Node.js backend and store them on Cloudinary.
* **Persistent Metadata Storage:** Save asset details (file name, secure URL, Cloudinary public ID, format, size, and timestamps) in MongoDB.
* **Media Management:** View uploaded files, preview media assets, and delete files from both Cloudinary and MongoDB.
* **CDN Asset Delivery:** Serve uploaded files via Cloudinary secure URLs without overloading the backend server.

## Tech Stack

* **Frontend:** React.js
* **Backend:** Node.js, Express.js
* **Database:** MongoDB
* **Cloud Media Storage:** Cloudinary

## Project Structure

```text
├── client/                 # React.js frontend
│   ├── src/
│   └── package.json
├── server/                 # Node.js backend
│   ├── models/             # MongoDB schemas
│   ├── routes/             # API endpoints
│   ├── config/             # DB & Cloudinary configuration
│   └── package.json
└── README.md

```

## Prerequisites

* **Node.js** (v18+ recommended)
* **MongoDB** (local instance or MongoDB Atlas URI)
* **Cloudinary Account** (Cloud Name, API Key, and API Secret)

## Getting Started

### 1. Clone the Repository

```bash
git clone [https://github.com/](https://github.com/)<your-username>/<your-repo-name>.git
cd <your-repo-name>

```

### 2. Backend Setup

```bash
cd server
npm install

```

Create a `.env` file inside the `server/` directory:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

```

Start the backend server:

```bash
npm start

```

### 3. Frontend Setup

```bash
cd ../client
npm install
npm start

```

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/files/upload` | Upload a file to Cloudinary and save metadata to MongoDB |
| `GET` | `/api/files` | Retrieve all stored file records |
| `DELETE` | `/api/files/:id` | Delete a file from Cloudinary and remove its MongoDB record |

*(Adjust the route paths above to match your backend routes.)*

## Author

**Sanskar Bandgar**

Portfolio: [mrsanskar.vercel.app](https://mrsanskar.vercel.app)

## License

This project is open source and available under the [MIT License](https://www.google.com/search?q=LICENSE).
