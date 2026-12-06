const { User, Report, SavedListing } = require("../../models");
const { updateUserSchema, reportSchema } = require("../validations/userValidation");

const updateUser = async (req, res) => {
  const user = req.user;
  const { error, value } = updateUserSchema.validate(req.body);
  if (error) {
    return res.status(400).json({
      error: error.details[0].message,
    });
  }

  try {
    const userExists = await User.findOne({ where: { user_id: user.user_id } });
    if (!userExists) {
      return res.status(404).json({
        status: false,
        error: "User not found",
      });
    }
    //   await userExists.update(value);(this also works but I prefer the below method)

    await User.update(value, { where: { user_id: user.user_id } });
    return res.status(200).json({
      status: true,
      message: "User updated successfully",
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: error.message || "Server error",
    });
  }
};

const saveDraft = async (req, res) => {
  const user = req.user;
  const { listing_id } = req.params;
  try {
    const checkSavedListing = await SavedListing.findOne({
      where: { user_id: user.user_id, listing_id },
    });
    if (checkSavedListing) {
      return res.status(400).json({
        status: false,
        message: "Listing already saved",
      });
    }
    await SavedListing.create({ user_id: user.user_id, listing_id });
    return res.status(200).json({
      status: true,
      message: "Listing saved successfully",
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: error.message || "Server error",
    });
  }
};

const deleteDraft = async (req, res) => {
  const user = req.user;
  const { listing_id } = req.params;

  try {
    const checkSavedListing = await SavedListing.findOne({
      where: { user_id: user.user_id, listing_id },
    });

    if (!checkSavedListing) {
      return res.status(404).json({
        status: false,
        message: "Listing not found",
      });
    }

    await SavedListing.destroy({
      where: { user_id: user.user_id, listing_id },
    });

    return res.status(200).json({
      status: true,
      message: "Listing deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: error.message || "Server error",
    });
  }
};

const getSavedListings = async (req, res) => {
  const user = req.user;

  try {
    const savedListings = await SavedListing.findAll({
      where: { user_id: user.user_id },
    });

    return res.status(200).json({
      status: true,
      data: savedListings,
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: error.message || "Server error",
    });
  }
};

const uploadProfilePicture = async (req, res) => {
  const user = req.user;

  if (!req.file) {
    return res.status(400).json({
      status: false,
      message: "No file uploaded",
    });
  }

  let newPublicId = null;

  try {
    const userExists = await User.findOne({ where: { user_id: user.user_id } });
    if (!userExists) {
      return res.status(404).json({
        status: false,
        message: "User not found",
      });
    }

    // Retrieve the old public ID before uploading the new image
    const oldPublicId = userExists.profile_image_id;

    const imageBase64 = `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`;

    // Upload the new image to Cloudinary
    const result = await cloudinary.uploader.upload(
      imageBase64,
      {
        folder: "sharelter/profile_pictures",
        resource_type: "image"
      }
    );

    console.log(`Uploaded: ${result.public_id}`);

    newPublicId = result.public_id;

    const url = cloudinary.url(result.public_id, {
      width: 400,
      height: 400,
      crop: "fill",
      gravity: "auto",
      fetch_format: "auto",
      quality: "auto",
      secure: true
    });

    console.log(`Optimized URL: ${url}`);

    profilePictureUrl = url;
    profilePicturePublicId = newPublicId;


    // Update the user's profile image URL and public ID in the database
    await User.update(
      { profile_image_url: profilePictureUrl, profile_image_id: profilePicturePublicId },
      { where: { user_id: user.user_id } }
    );


    // Delete the old image from Cloudinary if it exists

    if (oldPublicId) {
      try {
        const deleteResult = await cloudinary.uploader.destroy(oldPublicId);

        if (deleteResult.result !== "ok" && deleteResult.result !== "not found") {
          console.error(`Failed to delete old image: ${deleteResult}`);
        }
      } catch (deleteError) {
        console.error(`Error deleting old image: ${deleteError.message}`);
      }
    }

    return res.status(200).json({
      status: true,
      message: "Profile picture uploaded successfully",
      data: {
        profile_image_url: profilePictureUrl,
        profile_image_id: profilePicturePublicId
      }
    });
  } catch (error) {
    // Clean up the newly uploaded image if something failed
    if (newPublicId) {
      try {
        await cloudinary.uploader.destroy(newPublicId);
      } catch (cleanupError) {
        console.error(`Error cleaning up new image: ${cleanupError.message}`);
      }
    }


    return res.status(500).json({
      status: false,
      message: error.message || "Server error",
    });
  }


}

const reportUser = async (req, res, next) => {

    const { error, value } = reportSchema.validate(req.body);

    if (error) {
        return res.status(400).json({
            status: "error",
            message: error.details.map(detail => detail.message)
        });
    }

    try {
        const { description, type } = value;
        const report_id = uuidv4();
        const { reported_user_id } = req.params;
        const reporter_id = req.user_id;

        const user = await User.findOne({
            where: { user_id: reporter_id }
        });

        if (!user) {
            return res.status(404).json({
                status: false,
                message: "User not found"
            });
        }

        if (reporter_id === reported_user_id) {
            return res.status(400).json({
                status: false,
                message: "You cannot report yourself"
            });
        }

        const reportedUser = await User.findOne({
            where: { user_id: reported_user_id }
        });

        if (!reportedUser) {
            return res.status(404).json({
                status: false,
                message: "Reported user not found"
            });
        }

        const newReport = await Report.create({
            report_id,
            reporter_id,
            reported_user_id,
            description,
            type
        });

        return res.status(201).json({
            status: true,
            message: "Report submitted successfully",
            data: newReport
        });

    } catch (error) {
        next(error);
    }
};

const reportListing = async (req, res, next) => {

    const { error, value } = reportSchema.validate(req.body);

    if (error) {
        return res.status(400).json({
            status: "error",
            message: error.details.map(detail => detail.message)
        });
    }

    try {
        const { description, type } = value;
        const report_id = uuidv4();
        const { listing_id } = req.params;
        const reporter_id = req.user_id;

        const listing = await Listing.findOne({
            where: { listing_id }
        });

        if (!listing) {
            return res.status(404).json({
                status: false,
                message: "Listing not found"
            });
        }

        const newReport = await Report.create({
            report_id,
            reporter_id,
            listing_id,
            description,
            type
        });

        return res.status(201).json({
            status: true,
            message: "Report submitted successfully",
            data: newReport
        });

    } catch (error) {
        next(error);
    }
};



module.exports = {
  updateUser,
  reportUser,
  reportListing,
  saveDraft,
  deleteDraft,
  getSavedListings,
  uploadProfilePicture
};
