const express = require("express");
const app = express();

const { sql, dbConfig } = require("./db");

const bookController = require("./controllers/bookController");
const bookCopyController = require("./controllers/bookCopyController");
const authorController = require("./controllers/authorController");

// Allow the API to receive JSON request bodies
app.use(express.json());

// Test database connection
sql
  .connect(dbConfig)
  .then(() => {
    console.log("Connected to NPBookstore database!");
  })
  .catch((err) => {
    console.log("Database connection failed:", err);
  });

// =====================================
// GENERAL ROUTES
// =====================================

// GET all categories
app.get("/categories", (req, res) => {
  res.json([
    { id: 1, name: "Fiction" },
    { id: 2, name: "Non-Fiction" },
  ]);
});

// Home route
app.get("/", (req, res) => {
  res.send("Welcome to Book Catalogue API");
});

// About route
app.get("/about", (req, res) => {
  res.send("This is the Book Catalogue API");
});

// =====================================
// PUBLISHER API ROUTES
// =====================================

// GET all publishers
app.get("/publishers", async (req, res) => {
  try {
    const result = await sql.query("SELECT * FROM Publisher");
    res.status(200).json(result.recordset);
  } catch (err) {
    console.log("GET All Publishers Error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// GET publisher by ID
app.get("/publishers/:id", async (req, res) => {
  try {
    const result = await sql.query`
      SELECT * FROM Publisher
      WHERE PublisherID = ${req.params.id}
    `;

    if (result.recordset.length === 0) {
      return res.status(404).json({
        message: "Publisher not found",
      });
    }

    res.status(200).json(result.recordset[0]);
  } catch (err) {
    console.log("GET Publisher by ID Error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// POST new publisher
app.post("/publishers", async (req, res) => {
  try {
    const { PublisherID, Name } = req.body;

    if (PublisherID === undefined || !Name) {
      return res.status(400).json({
        message: "PublisherID and Name are required",
      });
    }

    await sql.query`
      INSERT INTO Publisher (PublisherID, Name)
      VALUES (${PublisherID}, ${Name})
    `;

    res.status(201).json({
      message: "Publisher created successfully",
    });
  } catch (err) {
    console.log("POST Publisher Error:", err);

    if (err.number === 2627 || err.number === 2601) {
      return res.status(409).json({
        message: "PublisherID already exists",
      });
    }

    res.status(500).json({ message: "Server error" });
  }
});

// PATCH publisher
app.patch("/publishers/:id", async (req, res) => {
  try {
    const { Name } = req.body;

    if (!Name) {
      return res.status(400).json({
        message: "Name is required",
      });
    }

    const result = await sql.query`
      UPDATE Publisher
      SET Name = ${Name}
      WHERE PublisherID = ${req.params.id}
    `;

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({
        message: "Publisher not found",
      });
    }

    res.status(200).json({
      message: "Publisher updated successfully",
    });
  } catch (err) {
    console.log("PATCH Publisher Error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// DELETE publisher
app.delete("/publishers/:id", async (req, res) => {
  try {
    const result = await sql.query`
      DELETE FROM Publisher
      WHERE PublisherID = ${req.params.id}
    `;

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({
        message: "Publisher not found",
      });
    }

    res.status(204).send();
  } catch (err) {
    console.log("DELETE Publisher Error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// =====================================
// BOOK API ROUTES (MVC)
// =====================================

app.get("/books", bookController.getAllBooks);

app.get("/books/:isbn", bookController.getBookByIsbn);

app.post("/books", bookController.createBook);

// =====================================
// BOOK COPY API ROUTES (MVC)
// =====================================

// GET one copy
app.get("/books/:isbn/copies/:copyNo", bookCopyController.getCopy);

// PUT update rental rate
app.put("/books/:isbn/copies/:copyNo", bookCopyController.updateRate);

// DELETE one copy
app.delete("/books/:isbn/copies/:copyNo", bookCopyController.deleteCopy);

// PUT rent a copy
app.put("/books/:isbn/copies/:copyNo/rent", bookCopyController.rentCopy);

// PUT return a copy
app.put("/books/:isbn/copies/:copyNo/return", bookCopyController.returnCopy);

// OAL Lab 11: POST add a new copy
app.post("/books/:isbn/copies", bookCopyController.createCopy);

// =====================================
// AUTHOR API ROUTES (MVC)
// =====================================

app.get("/authors", authorController.getAllAuthors);

app.get("/authors/:id", authorController.getAuthorById);

app.post("/authors", authorController.createAuthor);

app.put("/authors/:id", authorController.updateAuthor);

app.delete("/authors/:id", authorController.deleteAuthor);

// =====================================
// START SERVER
// =====================================

app.listen(3000, () => {
  console.log("Listening on port 3000");
});
