const authorModel = require("../models/authorModel");

// GET all authors
async function getAllAuthors(req, res) {
  try {
    const authors = await authorModel.getAllAuthors();
    res.status(200).json(authors);
  } catch (err) {
    console.log("GET All Authors Error:", err);
    res.status(500).json({ error: "Database error" });
  }
}

// GET author by ID
async function getAuthorById(req, res) {
  try {
    const author = await authorModel.getAuthorById(req.params.id);

    if (author === null) {
      return res.status(404).json({ error: "Not found" });
    }

    res.status(200).json(author);
  } catch (err) {
    console.log("GET Author by ID Error:", err);
    res.status(500).json({ error: "Database error" });
  }
}

// POST a new author
async function createAuthor(req, res) {
  try {
    const { AuthorID, Name } = req.body;

    if (AuthorID === undefined || !Name) {
      return res.status(400).json({
        error: "AuthorID and Name are required",
      });
    }

    await authorModel.createAuthor(AuthorID, Name);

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
}

// PUT update author
async function updateAuthor(req, res) {
  try {
    const { Name } = req.body;

    if (!Name) {
      return res.status(400).json({ error: "Name is required" });
    }

    const rowsAffected = await authorModel.updateAuthor(req.params.id, Name);

    if (rowsAffected === 0) {
      return res.status(404).json({ error: "Not found" });
    }

    res.status(200).json({
      message: "Author updated successfully",
    });
  } catch (err) {
    console.log("PUT Author Error:", err);
    res.status(500).json({ error: "Database error" });
  }
}

// DELETE author
async function deleteAuthor(req, res) {
  try {
    const rowsAffected = await authorModel.deleteAuthor(req.params.id);

    if (rowsAffected === 0) {
      return res.status(404).json({ error: "Not found" });
    }

    res.status(204).send();
  } catch (err) {
    console.log("DELETE Author Error:", err);
    res.status(500).json({ error: "Database error" });
  }
}

module.exports = {
  getAllAuthors,
  getAuthorById,
  createAuthor,
  updateAuthor,
  deleteAuthor,
};
