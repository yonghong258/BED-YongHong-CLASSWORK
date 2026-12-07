const express = require("express");
const app = express();

const { sql, dbConfig } = require("./db");
const Joi = require("joi");

// Lab 9: Copy validation schema
const copySchema = Joi.object({
  isbn: Joi.string().length(10).required(),
  copyNo: Joi.number().integer().min(1).required(),
});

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
  let connection;

  try {
    connection = await sql.connect(dbConfig);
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
  } finally {
    if (connection) await connection.close();
  }
});

// GET one book by ISBN
app.get("/books/:isbn", async (req, res) => {
  let connection;

  try {
    connection = await sql.connect(dbConfig);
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
  } finally {
    if (connection) await connection.close();
  }
});

// POST a new book and its author, in one transaction
app.post("/books", async (req, res) => {
  const { isbn, title, yearPublish, publisherId, bookCat, authorId } = req.body;

  let connection;
  let transaction;
  let transactionStarted = false;

  try {
    // Establish database connection
    connection = await sql.connect(dbConfig);

    // Create transaction using the connection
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

    // Save both inserts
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
  } finally {
    if (connection) {
      await connection.close();
    }
  }
});

// =====================================
// BOOK COPY API ROUTES (LAB 7)
// =====================================

// GET one copy of a book
app.get("/books/:isbn/copies/:copyNo", async (req, res) => {
  let connection;

  try {
    connection = await sql.connect(dbConfig);
    const request = connection.request();

    request.input("isbn", sql.Char(10), req.params.isbn);
    request.input("copyNo", sql.TinyInt, req.params.copyNo);

    const result = await request.query(
      "SELECT ISBN, CopyNo, RentalRate, Status FROM BookCopy " +
        "WHERE ISBN = @isbn AND CopyNo = @copyNo",
    );

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: "Not found" });
    }

    res.status(200).json(result.recordset[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  } finally {
    if (connection) await connection.close();
  }
});

// PUT: change one copy's rental rate
app.put("/books/:isbn/copies/:copyNo", async (req, res) => {
  let connection;

  try {
    connection = await sql.connect(dbConfig);
    const request = connection.request();

    request.input("isbn", sql.Char(10), req.params.isbn);
    request.input("copyNo", sql.TinyInt, req.params.copyNo);
    request.input("rentalRate", sql.SmallMoney, req.body.rentalRate);

    const result = await request.query(
      "UPDATE BookCopy SET RentalRate = @rentalRate OUTPUT INSERTED.* " +
        "WHERE ISBN = @isbn AND CopyNo = @copyNo",
    );

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ error: "Not found" });
    }

    res.status(200).json(result.recordset[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  } finally {
    if (connection) await connection.close();
  }
});

// DELETE one copy of a book
app.delete("/books/:isbn/copies/:copyNo", async (req, res) => {
  let connection;

  try {
    connection = await sql.connect(dbConfig);
    const request = connection.request();

    request.input("isbn", sql.Char(10), req.params.isbn);
    request.input("copyNo", sql.TinyInt, req.params.copyNo);

    const result = await request.query(
      "DELETE FROM BookCopy WHERE ISBN = @isbn AND CopyNo = @copyNo",
    );

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ error: "Not found" });
    }

    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  } finally {
    if (connection) await connection.close();
  }
});

// =====================================
// RENT AND RETURN API ROUTES (LAB 8 & 9)
// =====================================

// Step 1: Check whether a copy is available
async function checkAvailable(isbn, copyNo) {
  let connection;

  try {
    connection = await sql.connect(dbConfig);

    const result = await connection
      .request()
      .input("isbn", sql.Char(10), isbn)
      .input("copyNo", sql.TinyInt, copyNo)
      .query(
        "SELECT Status FROM BookCopy WHERE ISBN = @isbn AND CopyNo = @copyNo",
      );

    if (result.recordset.length === 0) return null;

    return result.recordset[0].Status === "D";
  } finally {
    if (connection) await connection.close();
  }
}

// Step 2: Mark a copy as rented
async function markRented(isbn, copyNo) {
  let connection;

  try {
    connection = await sql.connect(dbConfig);

    await connection
      .request()
      .input("isbn", sql.Char(10), isbn)
      .input("copyNo", sql.TinyInt, copyNo)
      .query(
        "UPDATE BookCopy SET Status = 'M' WHERE ISBN = @isbn AND CopyNo = @copyNo",
      );
  } finally {
    if (connection) await connection.close();
  }
}

// Step 3: Mark a copy as returned
async function markReturned(isbn, copyNo) {
  let connection;

  try {
    connection = await sql.connect(dbConfig);

    await connection
      .request()
      .input("isbn", sql.Char(10), isbn)
      .input("copyNo", sql.TinyInt, copyNo)
      .query(
        "UPDATE BookCopy SET Status = 'D' WHERE ISBN = @isbn AND CopyNo = @copyNo",
      );
  } finally {
    if (connection) await connection.close();
  }
}

// Step 4: Rent a copy
app.put("/books/:isbn/copies/:copyNo/rent", async (req, res) => {
  const { error, value } = copySchema.validate(req.params);

  if (error) {
    return res.status(400).json({ error: error.details[0].message });
  }

  const isbn = value.isbn;
  const copyNo = value.copyNo;

  try {
    const available = await checkAvailable(isbn, copyNo);

    if (available === null) {
      return res.status(404).json({ error: "Not found" });
    }

    if (available === false) {
      return res.status(409).json({ error: "Copy is already rented" });
    }

    await markRented(isbn, copyNo);

    res.status(200).json({
      ISBN: isbn,
      copyNo: copyNo,
      Status: "M",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// Step 5: Return a copy
app.put("/books/:isbn/copies/:copyNo/return", async (req, res) => {
  const { error, value } = copySchema.validate(req.params);

  if (error) {
    return res.status(400).json({ error: error.details[0].message });
  }

  try {
    const available = await checkAvailable(value.isbn, value.copyNo);

    if (available === null) {
      return res.status(404).json({ error: "Not found" });
    }

    if (available === true) {
      return res.status(409).json({ error: "Copy is not rented" });
    }

    await markReturned(value.isbn, value.copyNo);

    res.status(200).json({
      ISBN: value.isbn,
      copyNo: value.copyNo,
      Status: "D",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// Start the server
app.listen(3000, () => {
  console.log("Listening on port 3000");
});
