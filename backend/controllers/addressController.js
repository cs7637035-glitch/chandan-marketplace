
const mongoose = require("mongoose");
const Address = require("../models/Address");

// 1. Add New Address
const addAddress = async (req, res) => {
    try {
        const {
            fullName,
            phone,
            houseNo,
            street,
            city,
            state,
            pinCode,
            country,
            isDefault
        } = req.body;

        if (
            !fullName || !phone || !houseNo || !street ||
            !city || !state || !pinCode
        ) {
            return res.status(400).json({
                message: "All required address fields must be provided"
            });
        }

        if (!/^[0-9]{10}$/.test(phone)) {
            return res.status(400).json({
                message: "Phone number must contain exactly 10 digits"
            });
        }

        if (!/^[0-9]{6}$/.test(pinCode)) {
            return res.status(400).json({
                message: "PIN code must contain exactly 6 digits"
            });
        }

        const address = await Address.create({
            user: req.user.id,
            fullName,
            phone,
            houseNo,
            street,
            city,
            state,
            pinCode,
            country: country || "India",
            isDefault: isDefault === true
        });

        if (address.isDefault) {
            await Address.updateMany(
                {
                    user: req.user.id,
                    _id: { $ne: address._id }
                },
                { $set: { isDefault: false } }
            );
        }

        return res.status(201).json({
            message: "Address added successfully",
            address
        });

    } catch (error) {
        return res.status(500).json({
            message: "Failed to add address",
            error: error.message
        });
    }
};


// 2. View All Saved Addresses
const getMyAddresses = async (req, res) => {
    try {
        const addresses = await Address.find({
            user: req.user.id
        }).sort({ isDefault: -1, createdAt: -1 });

        return res.status(200).json({
            totalAddresses: addresses.length,
            addresses
        });

    } catch (error) {
        return res.status(500).json({
            message: "Failed to fetch addresses",
            error: error.message
        });
    }
};


// 3. Update Address
const updateAddress = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid address ID"
            });
        }

        const {
            fullName,
            phone,
            houseNo,
            street,
            city,
            state,
            pinCode,
            country,
            isDefault
        } = req.body;

        if (
            !fullName || !phone || !houseNo || !street ||
            !city || !state || !pinCode
        ) {
            return res.status(400).json({
                message: "All required address fields must be provided"
            });
        }

        if (!/^[0-9]{10}$/.test(phone)) {
            return res.status(400).json({
                message: "Phone number must contain exactly 10 digits"
            });
        }

        if (!/^[0-9]{6}$/.test(pinCode)) {
            return res.status(400).json({
                message: "PIN code must contain exactly 6 digits"
            });
        }

        const address = await Address.findOne({
            _id: id,
            user: req.user.id
        });

        if (!address) {
            return res.status(404).json({
                message: "Address not found"
            });
        }

        address.fullName = fullName;
        address.phone = phone;
        address.houseNo = houseNo;
        address.street = street;
        address.city = city;
        address.state = state;
        address.pinCode = pinCode;
        address.country = country || "India";

        if (isDefault === true) {
            address.isDefault = true;

            await Address.updateMany(
                {
                    user: req.user.id,
                    _id: { $ne: address._id }
                },
                { $set: { isDefault: false } }
            );
        } else if (isDefault === false) {
            address.isDefault = false;
        }

        await address.save();

        return res.status(200).json({
            message: "Address updated successfully",
            address
        });

    } catch (error) {
        return res.status(500).json({
            message: "Failed to update address",
            error: error.message
        });
    }
};


// 4. Delete Address
const deleteAddress = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid address ID"
            });
        }

        const address = await Address.findOneAndDelete({
            _id: id,
            user: req.user.id
        });

        if (!address) {
            return res.status(404).json({
                message: "Address not found"
            });
        }

        // If the default address was deleted,
        // make the newest remaining address default.
        if (address.isDefault) {
            const nextAddress = await Address.findOne({
                user: req.user.id
            }).sort({ createdAt: -1 });

            if (nextAddress) {
                nextAddress.isDefault = true;
                await nextAddress.save();
            }
        }

        return res.status(200).json({
            message: "Address deleted successfully"
        });

    } catch (error) {
        return res.status(500).json({
            message: "Failed to delete address",
            error: error.message
        });
    }
};


// 5. Set Default Address
const setDefaultAddress = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid address ID"
            });
        }

        const address = await Address.findOne({
            _id: id,
            user: req.user.id
        });

        if (!address) {
            return res.status(404).json({
                message: "Address not found"
            });
        }

        await Address.updateMany(
            { user: req.user.id },
            { $set: { isDefault: false } }
        );

        address.isDefault = true;
        await address.save();

        return res.status(200).json({
            message: "Default address updated successfully",
            address
        });

    } catch (error) {
        return res.status(500).json({
            message: "Failed to set default address",
            error: error.message
        });
    }
};


module.exports = {
    addAddress,
    getMyAddresses,
    updateAddress,
    deleteAddress,
    setDefaultAddress
};
