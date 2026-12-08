const Joi = require("joi");

const bookCopyModel = require("../models/bookCopyModel");
const bookModel = require("../models/bookModel");

// Lab 9 validation
const copySchema = Joi.object({
  isbn: Joi.string().length(10).required(),
  copyNo: Joi.number().integer().min(1).required(),
});

// OAL Lab 11: Add copy validation
const addCopySchema = Joi.object({
  isbn: Joi.string().length(10).required(),
  copyNo: Joi.number().integer().min(1).max(255).required(),
  rentalRate: Joi.number().min(2.5).required(),
});

// GET one copy
async function getCopy(req, res) {
  try {
    const result = await bookCopyModel.getCopy(
      req.params.isbn,
      req.params.copyNo,
    );

    if (!result) {
      return res.status(404).json({ error: "Not found" });
    }

    res.status(200).json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
}

// PUT: update rental rate
async function updateRate(req, res) {
  try {
    const result = await bookCopyModel.updateRate(
      req.params.isbn,
      req.params.copyNo,
      req.body.rentalRate,
    );

    if (!result) {
      return res.status(404).json({ error: "Not found" });
    }

    res.status(200).json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
}

// DELETE one copy
async function deleteCopy(req, res) {
  try {
    const result = await bookCopyModel.deleteCopy(
      req.params.isbn,
      req.params.copyNo,
    );

    if (result === 0) {
      return res.status(404).json({ error: "Not found" });
    }

    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
}

// Rent a copy
async function rentCopy(req, res) {
  const { error, value } = copySchema.validate(req.params);

  if (error) {
    return res.status(400).json({
      error: error.details[0].message,
    });
  }

  const isbn = value.isbn;
  const copyNo = value.copyNo;

  try {
    const available = await bookCopyModel.checkAvailable(isbn, copyNo);

    if (available === null) {
      return res.status(404).json({ error: "Not found" });
    }

    if (available === false) {
      return res.status(409).json({
        error: "Copy is already rented",
      });
    }

    await bookCopyModel.markRented(isbn, copyNo);

    res.status(200).json({
      ISBN: isbn,
      copyNo: copyNo,
      Status: "M",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
}

// Return a copy
async function returnCopy(req, res) {
  const { error, value } = copySchema.validate(req.params);

  if (error) {
    return res.status(400).json({
      error: error.details[0].message,
    });
  }

  try {
    const available = await bookCopyModel.checkAvailable(
      value.isbn,
      value.copyNo,
    );

    if (available === null) {
      return res.status(404).json({ error: "Not found" });
    }

    if (available === true) {
      return res.status(409).json({
        error: "Copy is not rented",
      });
    }

    await bookCopyModel.markReturned(value.isbn, value.copyNo);

    res.status(200).json({
      ISBN: value.isbn,
      copyNo: value.copyNo,
      Status: "D",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
}

// OAL Lab 11: Create a new book copy
async function createCopy(req, res) {
  // Combine URL parameter and request body
  const input = {
    isbn: req.params.isbn,
    copyNo: req.body.copyNo,
    rentalRate: req.body.rentalRate,
  };

  // Step 1: Validate input using Joi
  const { error, value } = addCopySchema.validate(input);

  if (error) {
    return res.status(400).json({
      error: error.details[0].message,
    });
  }

  try {
    // Step 2: Check whether the book exists
    const book = await bookModel.getBookByIsbn(value.isbn);

    if (!book) {
      return res.status(404).json({ error: "Not found" });
    }

    // Step 3: Check whether the copy already exists
    const existingCopy = await bookCopyModel.getCopy(value.isbn, value.copyNo);

    if (existingCopy) {
      return res.status(409).json({
        error: "Copy already exists",
      });
    }

    // Step 4: Add the new copy
    const newCopy = await bookCopyModel.addCopy(
      value.isbn,
      value.copyNo,
      value.rentalRate,
    );

    // Step 5: Return the new copy
    res.status(201).json(newCopy);
  } catch (err) {
    console.error("Create Copy Error:", err);
    res.status(500).json({ error: "Database error" });
  }
}

module.exports = {
  getCopy,
  updateRate,
  deleteCopy,
  rentCopy,
  returnCopy,
  createCopy,
};
