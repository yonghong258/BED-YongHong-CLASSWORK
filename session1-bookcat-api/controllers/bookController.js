const bookModel = require("../models/bookModel");

// GET all books (with optional title search)
async function getAllBooks(req, res) {
  try {
    const result = await bookModel.getAllBooks(req.query.title);

    res.status(200).json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
}

// GET one book by ISBN
async function getBookByIsbn(req, res) {
  try {
    const result = await bookModel.getBookByIsbn(req.params.isbn);

    if (!result) {
      return res.status(404).json({ error: "Not found" });
    }

    res.status(200).json(result);
  } catch (err) {
    console.log("GET Book by ISBN Error:", err);
    res.status(500).json({ error: "Database error" });
  }
}

// POST a new book and its author
async function createBook(req, res) {
  try {
    const result = await bookModel.createBook(req.body);

    res.status(201).json(result);
  } catch (err) {
    console.log("POST Book Error:", err);
    res.status(500).json({ error: "Database error" });
  }
}

module.exports = {
  getAllBooks,
  getBookByIsbn,
  createBook,
};
