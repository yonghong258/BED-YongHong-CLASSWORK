const Joi = require("joi");

const bookCopyModel = require("../models/bookCopyModel");

// Lab 9 validation
const copySchema = Joi.object({
  isbn: Joi.string().length(10).required(),
  copyNo: Joi.number().integer().min(1).required(),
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

module.exports = {
  getCopy,
  updateRate,
  deleteCopy,
  rentCopy,
  returnCopy,
};
