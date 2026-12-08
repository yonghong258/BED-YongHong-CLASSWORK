const { sql } = require("../db");

// GET all authors
async function getAllAuthors() {
  const result = await sql.query("SELECT * FROM Author");
  return result.recordset;
}

// GET author by ID
async function getAuthorById(id) {
  const result = await sql.query`
    SELECT * FROM Author
    WHERE AuthorID = ${id}
  `;

  if (result.recordset.length === 0) {
    return null;
  }

  return result.recordset[0];
}

// POST a new author
async function createAuthor(AuthorID, Name) {
  await sql.query`
    INSERT INTO Author (AuthorID, Name)
    VALUES (${AuthorID}, ${Name})
  `;
}

// PUT update author
async function updateAuthor(id, Name) {
  const result = await sql.query`
    UPDATE Author
    SET Name = ${Name}
    WHERE AuthorID = ${id}
  `;

  return result.rowsAffected[0];
}

// DELETE author
async function deleteAuthor(id) {
  const result = await sql.query`
    DELETE FROM Author
    WHERE AuthorID = ${id}
  `;

  return result.rowsAffected[0];
}

module.exports = {
  getAllAuthors,
  getAuthorById,
  createAuthor,
  updateAuthor,
  deleteAuthor,
};
