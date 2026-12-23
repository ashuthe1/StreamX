package handler

import (
	"errors"
	"os"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
)

const MaxUploadSize = 25 << 20

// Upload stores a blob the client has already encrypted. Its key travels inside
// the chat message, so the server never sees the contents or the file name.
func (h *Handler) Upload(c *fiber.Ctx) error {
	header, err := c.FormFile("file")
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "file is required")
	}
	if header.Size > MaxUploadSize {
		return fiber.NewError(fiber.StatusRequestEntityTooLarge, "file is larger than 25 MB")
	}
	file, err := header.Open()
	if err != nil {
		return err
	}
	defer file.Close()

	id := uuid.NewString()
	if err := h.files.Save(c.Context(), id, file); err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(fiber.Map{"id": id})
}

func (h *Handler) Download(c *fiber.Ctx) error {
	id, err := uuid.Parse(c.Params("id"))
	if err != nil {
		return fiber.NewError(fiber.StatusNotFound, "file not found")
	}
	body, err := h.files.Open(c.Context(), id.String())
	if errors.Is(err, os.ErrNotExist) {
		return fiber.NewError(fiber.StatusNotFound, "file not found")
	}
	if err != nil {
		return err
	}
	c.Set(fiber.HeaderContentType, fiber.MIMEOctetStream)
	c.Set(fiber.HeaderContentDisposition, "attachment")
	return c.SendStream(body)
}
