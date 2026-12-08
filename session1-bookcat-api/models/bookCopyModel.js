const { sql, dbConfig } = require("../db");

// GET one copy
async function getCopy(isbn, copyNo) {
  const connection = await sql.connect(dbConfig);

  const result = await connection
    .request()
    .input("isbn", sql.Char(10), isbn)
    .input("copyNo", sql.TinyInt, copyNo)
    .query(
      "SELECT ISBN, CopyNo, RentalRate, Status FROM BookCopy " +
        "WHERE ISBN = @isbn AND CopyNo = @copyNo",
    );

  return result.recordset[0] || null;
}

// UPDATE rental rate
async function updateRate(isbn, copyNo, rentalRate) {
  const connection = await sql.connect(dbConfig);

  const result = await connection
    .request()
    .input("isbn", sql.Char(10), isbn)
    .input("copyNo", sql.TinyInt, copyNo)
    .input("rentalRate", sql.SmallMoney, rentalRate)
    .query(
      "UPDATE BookCopy SET RentalRate = @rentalRate " +
        "OUTPUT INSERTED.* " +
        "WHERE ISBN = @isbn AND CopyNo = @copyNo",
    );

  return result.recordset[0] || null;
}

// DELETE one copy
async function deleteCopy(isbn, copyNo) {
  const connection = await sql.connect(dbConfig);

  const result = await connection
    .request()
    .input("isbn", sql.Char(10), isbn)
    .input("copyNo", sql.TinyInt, copyNo)
    .query("DELETE FROM BookCopy WHERE ISBN = @isbn AND CopyNo = @copyNo");

  return result.rowsAffected[0];
}

// Check whether copy is available
async function checkAvailable(isbn, copyNo) {
  const connection = await sql.connect(dbConfig);

  const result = await connection
    .request()
    .input("isbn", sql.Char(10), isbn)
    .input("copyNo", sql.TinyInt, copyNo)
    .query(
      "SELECT Status FROM BookCopy WHERE ISBN = @isbn AND CopyNo = @copyNo",
    );

  if (result.recordset.length === 0) {
    return null;
  }

  return result.recordset[0].Status === "D";
}

// Mark copy as rented
async function markRented(isbn, copyNo) {
  const connection = await sql.connect(dbConfig);

  await connection
    .request()
    .input("isbn", sql.Char(10), isbn)
    .input("copyNo", sql.TinyInt, copyNo)
    .query(
      "UPDATE BookCopy SET Status = 'M' " +
        "WHERE ISBN = @isbn AND CopyNo = @copyNo",
    );
}

// Mark copy as returned
async function markReturned(isbn, copyNo) {
  const connection = await sql.connect(dbConfig);

  await connection
    .request()
    .input("isbn", sql.Char(10), isbn)
    .input("copyNo", sql.TinyInt, copyNo)
    .query(
      "UPDATE BookCopy SET Status = 'D' " +
        "WHERE ISBN = @isbn AND CopyNo = @copyNo",
    );
}

// OAL Lab 11: Add a new copy
async function addCopy(isbn, copyNo, rentalRate) {
  const connection = await sql.connect(dbConfig);

  const result = await connection
    .request()
    .input("isbn", sql.Char(10), isbn)
    .input("copyNo", sql.TinyInt, copyNo)
    .input("rentalRate", sql.SmallMoney, rentalRate)
    .query(
      "INSERT INTO BookCopy (ISBN, CopyNo, RentalRate, DateIn, Status) " +
        "OUTPUT INSERTED.* " +
        "VALUES (@isbn, @copyNo, @rentalRate, GETDATE(), 'D')",
    );

  return result.recordset[0];
}

module.exports = {
  getCopy,
  updateRate,
  deleteCopy,
  checkAvailable,
  markRented,
  markReturned,
  addCopy,
};
