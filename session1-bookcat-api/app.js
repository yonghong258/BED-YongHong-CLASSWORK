const express = require("express");
const app = express();

const { sql, dbConfig } = require("./db");
const bookCopyController = require("./controllers/bookCopyController");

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
// BOOK API ROUTES
// =====================================

// GET books (LAB 10: Search by title)
app.get("/books", async (req, res) => {
  const { title } = req.query;

  try {
    const connection = await sql.connect(dbConfig);
    const request = connection.request();

    let query =
      "SELECT ISBN, Title, YearPublish, PublisherID, BookCat FROM Book";

    if (title) {
      query += " WHERE Title LIKE '%' + @title + '%'";
      request.input("title", sql.VarChar(200), title);
    }

    const result = await request.query(query);

    res.status(200).json(result.recordset);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// GET one book by ISBN
app.get("/books/:isbn", async (req, res) => {
  try {
    const connection = await sql.connect(dbConfig);
    const request = connection.request();

    request.input("isbn", sql.Char(10), req.params.isbn);

    const result = await request.query(
      "SELECT ISBN, Title, YearPublish, PublisherID, BookCat FROM Book WHERE ISBN = @isbn",
    );

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: "Not found" });
    }

    res.status(200).json(result.recordset[0]);
  } catch (err) {
    console.log("GET Book by ISBN Error:", err);
    res.status(500).json({ error: "Database error" });
  }
});

// POST a new book and its author, in one transaction
app.post("/books", async (req, res) => {
  const { isbn, title, yearPublish, publisherId, bookCat, authorId } = req.body;

  let transaction;
  let transactionStarted = false;

  try {
    const connection = await sql.connect(dbConfig);

    transaction = new sql.Transaction(connection);
    await transaction.begin();
    transactionStarted = true;

    // Insert book
    const bookRequest = transaction.request();

    bookRequest.input("isbn", sql.Char(10), isbn);
    bookRequest.input("title", sql.VarChar(200), title);
    bookRequest.input("yearPublish", sql.Char(4), yearPublish);
    bookRequest.input("publisherId", sql.SmallInt, publisherId);
    bookRequest.input("bookCat", sql.Char(2), bookCat);

    const bookResult = await bookRequest.query(
      "INSERT INTO Book (ISBN, Title, YearPublish, PublisherID, BookCat) " +
        "OUTPUT INSERTED.* VALUES (@isbn, @title, @yearPublish, @publisherId, @bookCat)",
    );

    // Insert author relationship
    const authorRequest = transaction.request();

    authorRequest.input("isbn", sql.Char(10), isbn);
    authorRequest.input("authorId", sql.SmallInt, authorId);

    await authorRequest.query(
      "INSERT INTO BookAuthor (ISBN, AuthorID) VALUES (@isbn, @authorId)",
    );

    await transaction.commit();
    transactionStarted = false;

    res.status(201).json(bookResult.recordset[0]);
  } catch (err) {
    console.log("POST Book Error:", err);

    if (transaction && transactionStarted) {
      try {
        await transaction.rollback();
      } catch (rollbackErr) {
        console.log("Rollback Error:", rollbackErr);
      }
    }

    res.status(500).json({ error: "Database error" });
  }
});

// =====================================
// BOOK COPY API ROUTES (MVC)
// =====================================

app.get("/books/:isbn/copies/:copyNo", bookCopyController.getCopy);

app.put("/books/:isbn/copies/:copyNo", bookCopyController.updateRate);

app.delete("/books/:isbn/copies/:copyNo", bookCopyController.deleteCopy);

app.put("/books/:isbn/copies/:copyNo/rent", bookCopyController.rentCopy);

app.put("/books/:isbn/copies/:copyNo/return", bookCopyController.returnCopy);

// =====================================
// AUTHOR API ROUTES (SESSION 2)
// =====================================

// GET all authors
app.get("/authors", async (req, res) => {
  try {
    const result = await sql.query("SELECT * FROM Author");
    res.status(200).json(result.recordset);
  } catch (err) {
    console.log("GET All Authors Error:", err);
    res.status(500).json({ error: "Database error" });
  }
});

// GET author by ID
app.get("/authors/:id", async (req, res) => {
  try {
    const result = await sql.query`
      SELECT * FROM Author
      WHERE AuthorID = ${req.params.id}
    `;

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: "Not found" });
    }

    res.status(200).json(result.recordset[0]);
  } catch (err) {
    console.log("GET Author by ID Error:", err);
    res.status(500).json({ error: "Database error" });
  }
});

// POST a new author
app.post("/authors", async (req, res) => {
  try {
    const { AuthorID, Name } = req.body;

    if (AuthorID === undefined || !Name) {
      return res.status(400).json({
        error: "AuthorID and Name are required",
      });
    }

    await sql.query`
      INSERT INTO Author (AuthorID, Name)
      VALUES (${AuthorID}, ${Name})
    `;

    res.status(201).json({
      message: "Author created successfully",
    });
  } catch (err) {
    console.log("POST Author Error:", err);

    if (err.number === 2627 || err.number === 2601) {
      return res.status(409).json({
        error: "AuthorID already exists",
      });
    }

    res.status(500).json({ error: "Database error" });
  }
});

// PUT update author
app.put("/authors/:id", async (req, res) => {
  try {
    const { Name } = req.body;

    if (!Name) {
      return res.status(400).json({ error: "Name is required" });
    }

    const result = await sql.query`
      UPDATE Author
      SET Name = ${Name}
      WHERE AuthorID = ${req.params.id}
    `;

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ error: "Not found" });
    }

    res.status(200).json({
      message: "Author updated successfully",
    });
  } catch (err) {
    console.log("PUT Author Error:", err);
    res.status(500).json({ error: "Database error" });
  }
});

// DELETE author
app.delete("/authors/:id", async (req, res) => {
  try {
    const result = await sql.query`
      DELETE FROM Author
      WHERE AuthorID = ${req.params.id}
    `;

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ error: "Not found" });
    }

    res.status(204).send();
  } catch (err) {
    console.log("DELETE Author Error:", err);
    res.status(500).json({ error: "Database error" });
  }
});

// =====================================
// START SERVER
// =====================================

app.listen(3000, () => {
  console.log("Listening on port 3000");
});
