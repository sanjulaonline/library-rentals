# Library Rentals

A MERN application for browsing a book catalog, building a rental cart, and checking out with a mock payment flow. Rentals cost LKR 100 per copy for 14 days. Change both values in [server/config/library.js](server/config/library.js).

The `client` uses React, Vite, React Router, Axios, Context, and plain CSS. The `server` uses Express, Mongoose, MongoDB GridFS, Multer, JWT, bcrypt, and Nodemailer.

## Install and configure

Use Node.js 22.12 or later. From the project root in PowerShell, install both sets of dependencies and create the local environment files if they are absent.

```powershell
npm ci --prefix server
npm ci --prefix client
if (!(Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
if (!(Test-Path client/.env)) { Copy-Item client/.env.example client/.env }
```

| Environment variable | Value |
| --- | --- |
| `MONGO_URI` | MongoDB replica-set connection string with a database name, such as `mongodb://127.0.0.1:27017/library_rentals?replicaSet=rs0` |
| `JWT_SECRET` | A randomly generated secret for signing tokens. In PowerShell, `([guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N'))` prints a value you can put in `server/.env`. |
| `PORT`, `CLIENT_URL` | API port and frontend origin. Defaults are `5000` and `http://localhost:5173`. |
| `VITE_API_URL` | Frontend API base URL. Default is `http://localhost:5000/api`. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Gmail SMTP settings. Use `smtp.gmail.com`, `587`, your full Gmail address, and a Google app password. |
| `DEMO_ADMIN_EMAIL`, `DEMO_ADMIN_PASSWORD` | Optional credentials for the administrator created by the seed command. There are no shared demo credentials. |

### MongoDB

Checkout uses a MongoDB transaction, so use a replica set. For Atlas, create a cluster and database user, allow your client IP, and set `MONGO_URI` to the Atlas connection string with a database name. For local development, install MongoDB Community Server and MongoDB Shell. Start a single-node replica set in one terminal, using an available port and a dedicated data directory. [MongoDB replica-set setup](https://www.mongodb.com/docs/manual/tutorial/deploy-replica-set/)

```powershell
$libraryMongoData = Join-Path $env:LOCALAPPDATA 'library-rentals-mongo'
New-Item -ItemType Directory -Force -Path $libraryMongoData
mongod --dbpath $libraryMongoData --bind_ip 127.0.0.1 --port 27017 --replSet rs0
```

Initialize it once from a second terminal.

```powershell
mongosh "mongodb://127.0.0.1:27017/?directConnection=true"
```

```javascript
rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: '127.0.0.1:27017' }] })
```

After the shell shows that the node is primary, use `mongodb://127.0.0.1:27017/library_rentals?replicaSet=rs0` in `server/.env`.

### Gmail

Enable 2-Step Verification and generate a Google app password. Enter your address and app password in `server/.env`. Without SMTP credentials, checkout still succeeds and reports `not_configured`. If SMTP rejects a message after checkout, the API reports `failed` and the rental stays in My Rentals. [Google app password setup](https://support.google.com/accounts/answer/185833)

## Seed and run

```powershell
npm run seed --prefix server
npm start --prefix server
```

In a second terminal, run `npm run dev --prefix client` and open [Library Rentals](http://localhost:5173). The seed adds 20 books and local covers in GridFS. Re-running it preserves stock and uploaded covers. You can register a regular account from the interface. If you configured a demo administrator, use those credentials to log in via the API and get a token for cover uploads.

## API

All paths are under `/api`. Protected requests require `Authorization: Bearer <token>`. Errors return a JSON object with a `message`.

| Method and path | Access | Input or behavior |
| --- | --- | --- |
| `POST /auth/register` | Public | `name`, `email`, `password` |
| `POST /auth/login` | Public | `email`, `password` |
| `GET /books` | Public | `search`, `category`, `format`, `availability` (`all` or `available`), `page`, `limit` |
| `GET /books/:id` | Public | Book details and rental terms |
| `GET /books/:id/cover` | Public | Streams the cover from GridFS |
| `POST /books/:id/cover` | Administrator | Multipart field `cover`. PNG, JPEG, or WebP up to 3 MB. |
| `GET /cart` | Reader | Current account cart and rental terms |
| `POST /cart/items` | Reader | `book` (ID), `format`, `quantity` to add |
| `PUT /cart/items/:bookId` | Reader | `format`, new `quantity` |
| `DELETE /cart/items/:bookId` | Reader | `format` query parameter |
| `POST /cart/merge` | Reader | `items` with `book`, `format`, and `quantity`. Supply a stable UUID as `mergeId` to safely retry the same guest cart. |
| `POST /orders/checkout` | Reader | Uses the account cart. Returns `order` and `emailStatus`. |
| `GET /orders` | Reader | Lists the signed-in reader's rentals |
| `GET /orders/:id` | Reader | Retrieves the reader's own rental |

## Verification

```powershell
npm test --prefix server
npm run build --prefix client
```

Tests use an isolated, temporary database on the configured replica set. Set `TEST_MONGO_URI` to use a different server. The test suite verifies authentication, seeding, GridFS, combined filters, pagination, cart merging, concurrent checkout, inventory rollback, totals, due dates, and order ownership. It also verifies that Nodemailer can deliver to a local SMTP test server and that SMTP rejection leaves a completed rental intact. Live Gmail delivery requires your account credentials.

## Known limitations

Checkout is simulated. Stock is committed at checkout and remains rented when the due date passes. Email sends once per completed checkout, and Gmail requires account setup. Guest carts are stored in the current browser.
