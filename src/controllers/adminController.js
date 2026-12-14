const { User, Listing, AuditLog, Report, ReportAction } = require("../../models");
const { v4: uuidv4 } = require("uuid");
const { sendEmail } = require("../utils/utils");
const { reportFormSchema } = require("../validations/adminValidation");


// const getAllUsers = async (req, res) => {
//     try {
//         const users = await User.findAll({
//             where: {
//                 is_active: true,
//                 role: ["tenant", "landlord", "agent"]
//             },
//             attributes: { exclude: ["password_salt", "password_hash"] }
//         })
//         res.status(200).json({
//             status: true,
//             message: "Users fetched successfully",
//             data: users
//         })
//     } catch (error) {
//         res.status(500).json({
//             status: false,
//             message: "Error fetching users"
//         })
//     }
// }


// const getAllListings = async (req, res) => {
//     try {
//         const listings = await Listing.findAll({
//             where: {
//                 verification_status: "verified"
//             },
//             attributes: { exclude: ["reason_for_rejection"] }
//         })
//         res.status(200).json({
//             status: true,
//             message: "Listings fetched successfully",
//             data: listings
//         })
//     } catch (error) {
//         res.status(500).json({
//             status: false,
//             message: "Error fetching listings"
//         })
//     }
// }


// const getPendingLists = async (req, res) => {
//     try {
//         const listings = await Listing.findAll({
//             where: {
//                 verification_status: "pending"
//             },
//             attributes: { exclude: ["reason_for_rejection"] }
//         })
//         res.status(200).json({
//             status: true,
//             message: "Pending listings fetched successfully",
//             data: listings
//         })
//     } catch (error) {
//         res.status(500).json({
//             status: false,
//             message: "Error fetching pending listings"
//         })
//     }
// }

// const getPendingReports = async (req, res) => {
//     try {
//         const reports = await Report.findAll({
//             where: {
//                 status: "pending"
//             }
//         })
//         res.status(200).json({
//             status: true,
//             message: "Pending reports fetched successfully",
//             data: reports
//         })
//     } catch (error) {
//         res.status(500).json({
//             status: false,
//             message: "Error fetching pending reports"
//         })
//     }
// }

const getAllUsers = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1); // Default to page 1 if not provided
        const limit = Math.min(10, parseInt(req.query.limit, 10) || 10); // Default to 10 items per page if not provided
        const offset = (page - 1) * limit;

        const { count, rows: users } = await User.findAndCountAll({
            where: {
                is_active: true,
                role: ["tenant", "landlord", "agent"]
            },
            attributes: { exclude: ["password_salt", "password_hash"] },
            limit,
            offset
        });

        res.status(200).json({
            status: true,
            message: "Users fetched successfully",
            data: users,
            pagination: {
                page,
                limit,
                total: count
            }
        });
    } catch (error) {
        res.status(500).json({
            status: false,
            message: "Error fetching users"
        });
    }
}


const getAllListings = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1); // Default to page 1 if not provided
        const limit = Math.min(10, parseInt(req.query.limit, 10) || 10); // Default to 10 items per page if not provided
        const offset = (page - 1) * limit;

        const { count, rows: listings } = await Listing.findAndCountAll({
            where: {
                verification_status: "verified"
            },
            attributes: { exclude: ["reason_for_rejection"] },
            limit,
            offset
        });
        res.status(200).json({
            status: true,
            message: "Verified listings fetched successfully",
            data: listings,
            pagination: {
                page,
                limit,
                total: count
            }
        });
    } catch (error) {
        res.status(500).json({
            status: false,
            message: "Error fetching verified listings"
        });
    }
}


const getPendingListings = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1); // Default to page 1 if not provided
        const limit = Math.min(10, parseInt(req.query.limit, 10) || 10); // Default to 10 items per page if not provided
        const offset = (page - 1) * limit;

        const { count, rows: listings } = await Listing.findAndCountAll({
            where: {
                verification_status: "pending"
            },
            attributes: { exclude: ["reason_for_rejection"] },
            limit,
            offset
        });
        res.status(200).json({
            status: true,
            message: "Pending listings fetched successfully",
            data: listings,
            pagination: {
                page,
                limit,
                total: count
            }
        });
    } catch (error) {
        res.status(500).json({
            status: false,
            message: "Error fetching pending listings"
        });
    }
}


const getPendingReports = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1); // Default to page 1 if not provided
        const limit = Math.min(10, parseInt(req.query.limit, 10) || 10); // Default to 10 items per page if not provided

        const offset = (page - 1) * limit;
        const { count, rows: reports } = await Report.findAndCountAll({
            where: {
                status: "pending"
            },
            limit,
            offset
        });
        res.status(200).json({
            status: true,
            message: "Pending reports fetched successfully",
            data: reports,
            pagination: {
                page,
                limit,
                total: count
            }
        });
    } catch (error) {
        res.status(500).json({
            status: false,
            message: "Error fetching pending reports"
        });
    }
}


const approveListing = async (req, res) => {
    const { listing_id } = req.params
    const t = await sequelize.transaction(); // Start a transaction
    try {
        const listing = await Listing.findByPk(listing_id, { transaction: t })

        if (!listing) {
            return res.status(404).json({
                status: false,
                message: "Listing not found"
            })
        }
        if (listing.verification_status === "verified") {
            return res.status(400).json({
                status: false,
                message: "Listing is already verified"
            })
        }

        const user = await User.findByPk(listing.user_id, { transaction: t })

        listing.verification_status = "verified"
        await listing.save({ transaction: t })

        const audit_id = uuidv4(); // Generate a unique audit_id

        await AuditLog.create({
            audit_id,
            admin_id: req.user.user_id, // Assuming you have the admin's user_id in req.user
            action_taken: "Approved Listing",
            description: `Listing with ID ${listing_id} has been approved by admin ${req.user.user_id}`
        }, { transaction: t })

        await t.commit(); // Commit the transaction

        const payload = {
            firstName: user.first_name
        }

        await sendEmail(user.email, "Sharelter", payload, "listingApproved")

        res.status(200).json({
            status: true,
            message: "Listing approved successfully",
            data: listing
        })
    } catch (error) {
        await t.rollback(); // Rollback the transaction in case of error
        res.status(500).json({
            status: false,
            message: "Error approving listing"
        })
    }
}


const rejectListing = async (req, res) => {
    const { listing_id } = req.params
    const { reason_for_rejection } = req.body
    const t = await sequelize.transaction();

    try {
        const listing = await Listing.findByPk(listing_id, { transaction: t })

        if (!listing) {
            return res.status(404).json({
                status: false,
                message: "Listing not found"
            })
        }

        const user = await User.findByPk(listing.user_id, { transaction: t })

        if (!reason_for_rejection) {
            return res.status(400).json({
                status: false,
                message: "Reason for rejection is required"
            })
        }

        if (listing.verification_status === "verified") {
            return res.status(400).json({
                status: false,
                message: "Listing is already verified"
            })
        }

        if (listing.verification_status === "rejected") {
            return res.status(400).json({
                status: false,
                message: "Listing is already rejected"
            })
        }
        listing.verification_status = "rejected"
        listing.reason_for_rejection = reason_for_rejection
        await listing.save({ transaction: t })

        const audit_id = uuidv4(); // Generate a unique audit_id

        await AuditLog.create({
            audit_id,
            admin_id: req.user.user_id, // Assuming you have the admin's user_id in req.user
            action_taken: "Rejected Listing",
            description: `Listing with ID ${listing_id} has been rejected by admin ${req.user.user_id}`
        }, { transaction: t })

        await t.commit(); // Commit the transaction

        const payload = {
            firstName: user.first_name,
            verification_status: listing.verification_status,
            reason_for_rejection: listing.reason_for_rejection
        }

        await sendEmail(user.email, "Sharelter", payload, "listingRejected")

        res.status(200).json({
            status: true,
            message: "Listing rejected successfully",
            data: listing
        })
    } catch (error) {
        await t.rollback(); // Rollback the transaction in case of error
        res.status(500).json({
            status: false,
            message: "Error rejecting listing"
        })
    }
}


const suspendListing = async (req, res) => {
    const { listing_id } = req.params
    const t = await sequelize.transaction();

    try {
        const listing = await Listing.findByPk(listing_id, { transaction: t })

        if (!listing) {
            return res.status(404).json({
                status: false,
                message: "Listing not found"
            })
        }

        const user = await User.findByPk(listing.user_id, { transaction: t })

        if (listing.suspended) {
            return res.status(500).json({
                status: false,
                message: "Listing is already suspended"
            })
        }

        if (listing.verification_status === "rejected") {
            return res.status(400).json({
                status: false,
                message: "Listing is already rejected"
            })
        }

        listing.suspended = true
        await listing.save({ transaction: t })

        const audit_id = uuidv4(); // Generate a unique audit_id

        await AuditLog.create({
            audit_id,
            admin_id: req.user.user_id,
            action_taken: "Suspended Listing",
            description: `Listing with ID ${listing_id} has been suspended by admin ${req.user.user_id}`
        }, { transaction: t })

        await t.commit(); // Commit the transaction

        const payload = {
            firstName: user.first_name
        }

        await sendEmail(user.email, "Sharelter", payload, "listingSuspended")

        res.status(200).json({
            status: true,
            message: "Listing suspended successfully",
            data: listing
        })


    } catch (error) {
        await t.rollback(); // Rollback the transaction in case of error
        res.status(500).json({
            status: false,
            message: "Error suspending listing"
        })
    }
}


const unsuspendListing = async (req, res) => {
    const { listing_id } = req.params
    const t = await sequelize.transaction();

    try {
        const listing = await Listing.findByPk(listing_id, { transaction: t })

        if (!listing) {
            return res.status(404).json({
                status: false,
                message: "Listing not found"
            })
        }

        const user = await User.findByPk(listing.user_id, { transaction: t })

        if (!listing.suspended) {
            return res.status(500).json({
                status: false,
                message: "Listing is already unsuspended"
            })
        }

        listing.suspended = false
        await listing.save({ transaction: t })

        const audit_id = uuidv4(); // Generate a unique audit_id

        await AuditLog.create({
            audit_id,
            admin_id: req.user.user_id,
            action_taken: "Unsuspended Listing",
            description: `Listing with ID ${listing_id} has been unsuspended by admin ${req.user.user_id}`
        }, { transaction: t })

        await t.commit(); // Commit the transaction

        const payload = {
            firstName: user.first_name
        }

        await sendEmail(user.email, "Sharelter", payload, "listingUnsuspended")

        res.status(200).json({
            status: true,
            message: "Listing unsuspended successfully",
            data: listing
        })



    } catch (error) {
        await t.rollback(); // Rollback the transaction in case of error
        res.status(500).json({
            status: false,
            message: "Error suspending listing"
        })
    }
}


const suspendUser = async (req, res) => {
    const { user_id } = req.params
    const t = await sequelize.transaction();

    try {
        const user = await User.findByPk(user_id, { transaction: t })

        if (!user) {
            return res.status(404).json({
                status: false,
                message: "User not found"
            })
        }

        if (user.suspended) {
            return res.status(500).json({
                status: false,
                message: "User is already suspended"
            })
        }

        user.suspended = true
        await user.save({ transaction: t })

        const audit_id = uuidv4(); // Generate a unique audit_id

        await AuditLog.create({
            audit_id,
            admin_id: req.user.user_id,
            action_taken: "Suspended User",
            description: `User with ID ${user_id} has been suspended by admin ${req.user.user_id}`
        }, { transaction: t })

        await t.commit(); // Commit the transaction

        const payload = {
            firstName: user.first_name
        }

        await sendEmail(user.email, "Sharelter", payload, "userSuspended")

        res.status(200).json({
            status: true,
            message: "User suspended successfully",
            data: user
        })

    } catch (error) {
        await t.rollback(); // Rollback the transaction in case of error
        res.status(500).json({
            status: false,
            message: "Error suspending user"
        })
    }
}


const unsuspendUser = async (req, res) => {
    const { user_id } = req.params
    const t = await sequelize.transaction();

    try {
        const user = await User.findByPk(user_id, { transaction: t })

        if (!user) {
            return res.status(404).json({
                status: false,
                message: "User not found"
            })
        }

        if (!user.suspended) {
            return res.status(500).json({
                status: false,
                message: "User is not suspended"
            })
        }

        user.suspended = false
        await user.save({ transaction: t })

        const audit_id = uuidv4(); // Generate a unique audit_id

        await AuditLog.create({
            audit_id,
            admin_id: req.user.user_id,
            action_taken: "Unsuspended User",
            description: `User with ID ${user_id} has been unsuspended by admin ${req.user.user_id}`
        }, { transaction: t })

        await t.commit(); // Commit the transaction

        const payload = {
            firstName: user.first_name
        }

        await sendEmail(user.email, "Sharelter", payload, "userUnsuspended")

        res.status(200).json({
            status: true,
            message: "User unsuspended successfully",
            data: user
        })

    } catch (error) {
        await t.rollback(); // Rollback the transaction in case of error
        res.status(500).json({
            status: false,
            message: "Error unsuspending user"
        })
    }
}


const getDashboardStats = async (req, res) => {

    try {
        const [
            totalUsers,
            totalListings,
            pendingListings,
            approvedListings,
            rejectedListings,
            pendingReports
        ] = await Promise.all([
            User.count(),

            Listing.count(),

            Listing.count({
                where: { verification_status: 'pending' }
            }),

            Listing.count({
                where: { verification_status: 'verified' }
            }),

            Listing.count({
                where: { verification_status: 'rejected' }
            }),

            Report.count({
                where: { status: 'pending' }
            })
        ]);

        res.status(200).json({
            status: true,
            message: "Dashboard stats fetched successfully",
            data: {
                totalUsers,
                totalListings,
                pendingListings,
                approvedListings,
                rejectedListings,
                pendingReports
            }
        })

    } catch (error) {
        res.status(500).json({
            status: false,
            message: "Error fetching dashboard stats"
        })
    }
}


const resolveReport = async (req, res) => {
    const { report_id } = req.params

    const { error, value } = reportFormSchema.validate(req.body, { abortEarly: false });
    console.log("Validation error:", error); // Log the validation error for debugging

    if (error) {
        return res.status(400).json({
            status: "error",
            message: error.details.map(detail => detail.message)
        });
    }

    const t = await sequelize.transaction();

    try {
        const report = await Report.findByPk(report_id, { transaction: t })

        if (!report) {
            return res.status(404).json({
                status: false,
                message: "Report not found"
            })
        }

        report.status = "resolved"
        await report.save({ transaction: t })

        await ReportAction.create({
            report_id: report.report_id,
            admin_id: req.user.user_id,
            report_action: value.report_action
        }, { transaction: t })

        await AuditLog.create({
            audit_id: uuidv4(),
            admin_id: req.user.user_id,
            action_taken: "Resolved Report",
            description: `Report with ID ${report_id} has been resolved by admin ${req.user.user_id}`
        }, { transaction: t })

        await t.commit()

        res.status(200).json({
            status: true,
            message: "Report resolved successfully",
            data: report
        })

    } catch (error) {
        await t.rollback()
        res.status(500).json({
            status: false,
            message: "Error resolving report"
        })
    }
}


const dismissReport = async (req, res) => {
    const { report_id } = req.params

    const { error, value } = reportFormSchema.validate(req.body, { abortEarly: false });
    console.log("Validation error:", error); // Log the validation error for debugging

    if (error) {
        return res.status(400).json({
            status: "error",
            message: error.details.map(detail => detail.message)
        });
    }

    const t = await sequelize.transaction();

    try {
        const report = await Report.findByPk(report_id, { transaction: t })

        if (!report) {
            return res.status(404).json({
                status: false,
                message: "Report not found"
            })
        }

        report.status = "dismissed"
        await report.save({ transaction: t })

        await ReportAction.create({
            report_id: report.report_id,
            admin_id: req.user.user_id,
            report_action: value.report_action
        }, { transaction: t })

        await AuditLog.create({
            audit_id: uuidv4(),
            admin_id: req.user.user_id,
            action_taken: "Dismissed Report",
            description: `Report with ID ${report_id} has been dismissed by admin ${req.user.user_id}`
        }, { transaction: t })

        await t.commit()

        res.status(200).json({
            status: true,
            message: "Report dismissed successfully",
            data: report
        })

    } catch (error) {
        await t.rollback()
        res.status(500).json({
            status: false,
            message: "Error dismissing report"
        })
    }
}


const getReportActions = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1); // Default to page 1 if not provided
        const limit = Math.min(10, parseInt(req.query.limit, 10) || 10); // Default to 10 items per page if not provided
        const offset = (page - 1) * limit;

        const { count, rows: reportActions } = await ReportAction.findAndCountAll({
            limit,
            offset
        });

        res.status(200).json({
            status: true,
            message: "Report actions fetched successfully",
            data: reportActions,
            pagination: {
                page,   
                limit,
                total: count
            }
        });
    } catch (error) {
        res.status(500).json({
            status: false,
            message: "Error fetching report actions"
        });
    }
}


module.exports = {
    getAllUsers,
    getAllListings,
    getPendingListings,
    getDashboardStats,
    rejectListing,
    approveListing,
    suspendListing,
    unsuspendListing,
    getPendingReports,
    suspendUser,
    unsuspendUser,
    resolveReport,
    dismissReport,
    getReportActions
}