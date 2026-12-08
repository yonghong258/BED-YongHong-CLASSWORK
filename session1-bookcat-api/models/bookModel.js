const { sql, dbConfig } = require("../db");

// GET all books, with optional title search
async function getAllBooks(title) {
  const connection = await sql.connect(dbConfig);
  const request = connection.request();

  let query = "SELECT ISBN, Title, YearPublish, PublisherID, BookCat FROM Book";

  if (title) {
    query += " WHERE Title LIKE '%' + @title + '%'";
    request.input("title", sql.VarChar(200), title);
  }

  const result = await request.query(query);

  return result.recordset;
}

// GET one book by ISBN
async function getBookByIsbn(isbn) {
  const connection = await sql.connect(dbConfig);

  const result = await connection
    .request()
    .input("isbn", sql.Char(10), isbn)
    .query(
      "SELECT ISBN, Title, YearPublish, PublisherID, BookCat " +
        "FROM Book WHERE ISBN = @isbn",
    );

  return result.recordset[0] || null;
}

// POST a new book and its author, in one transaction
async function createBook(book) {
  const { isbn, title, yearPublish, publisherId, bookCat, authorId } = book;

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

    return bookResult.recordset[0];
  } catch (err) {
    if (transaction && transactionStarted) {
      try {
        await transaction.rollback();
      } catch (rollbackErr) {
        console.log("Rollback Error:", rollbackErr);
      }
    }

    throw err;
  }
}

module.exports = {
  getAllBooks,
  getBookByIsbn,
  createBook,
};
